import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';
import type { AtlasFrame, AtlasMeta } from '../src/game/render/spriteAtlas';

/** PNG 文件签名 */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** 图集每行最大帧数 */
const MAX_COLUMNS = 8;

/** 解码后的 RGBA 图像 */
interface RgbaImage {
  /** 像素宽度 */
  width: number;
  /** 像素高度 */
  height: number;
  /** 逐行 RGBA 像素数据 */
  data: Buffer;
}

/** 像素包围盒，右边界与下边界为开区间 */
interface PixelBounds {
  /** 左边界（含） */
  left: number;
  /** 上边界（含） */
  top: number;
  /** 右边界（不含） */
  right: number;
  /** 下边界（不含） */
  bottom: number;
}

/** 待打包的动画帧 */
interface FrameEntry {
  /** 图集帧名 */
  name: string;
  /** 所属动作 id */
  action: string;
  /** 按动作包围盒裁切后的像素 */
  image: RgbaImage;
  /** 与颜色帧对齐的法向图，缺省表示该帧没有法向数据 */
  normal?: RgbaImage;
  /** 帧左上角到脚底中心的横向偏移 */
  pivotX: number;
  /** 帧左上角到脚底中心的纵向偏移 */
  pivotY: number;
}

/** PNG 颜色类型到通道数的映射 */
const CHANNELS_BY_COLOR_TYPE: Record<number, number> = {
  0: 1,
  2: 3,
  4: 2,
  6: 4,
};

/** CRC32 查表，编码 PNG 分块时使用 */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) === 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

/**
 * 计算字节序列的 CRC32
 * @param buffer 待计算的字节序列
 */
function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (let index = 0; index < buffer.length; index += 1) {
    crc = CRC_TABLE[(crc ^ buffer[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Paeth 预测器，供 PNG 反滤波使用
 * @param left 左侧像素值
 * @param up 上方像素值
 * @param upLeft 左上方像素值
 */
function paeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft;
  const distanceLeft = Math.abs(estimate - left);
  const distanceUp = Math.abs(estimate - up);
  const distanceUpLeft = Math.abs(estimate - upLeft);
  if (distanceLeft <= distanceUp && distanceLeft <= distanceUpLeft) {
    return left;
  }
  if (distanceUp <= distanceUpLeft) {
    return up;
  }
  return upLeft;
}

/**
 * 把解码后的原始像素统一转换为 RGBA
 * @param width 图像宽度
 * @param height 图像高度
 * @param channels 原始通道数
 * @param bitDepth 每通道位数，8 或 16
 * @param pixels 原始像素数据
 */
function toRgba(
  width: number,
  height: number,
  channels: number,
  bitDepth: number,
  pixels: Buffer,
): RgbaImage {
  const bytesPerSample = bitDepth / 8;
  if (channels === 4 && bitDepth === 8) {
    return { width, height, data: Buffer.from(pixels) };
  }

  const data = Buffer.alloc(width * height * 4);
  for (let index = 0; index < width * height; index += 1) {
    const source = index * channels * bytesPerSample;
    const target = index * 4;
    const sample = (channel: number): number => pixels[source + channel * bytesPerSample];
    if (channels === 1) {
      const gray = sample(0);
      data[target] = gray;
      data[target + 1] = gray;
      data[target + 2] = gray;
      data[target + 3] = 255;
    } else if (channels === 2) {
      const gray = sample(0);
      data[target] = gray;
      data[target + 1] = gray;
      data[target + 2] = gray;
      data[target + 3] = sample(1);
    } else {
      data[target] = sample(0);
      data[target + 1] = sample(1);
      data[target + 2] = sample(2);
      data[target + 3] = channels === 4 ? sample(3) : 255;
    }
  }
  return { width, height, data };
}

/**
 * 解码 8 位非隔行扫描 PNG
 * @param buffer PNG 文件字节
 */
function decodePng(buffer: Buffer): RgbaImage {
  let offset = PNG_SIGNATURE.length;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatChunks: Buffer[] = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += length + 12;
  }

  if ((bitDepth !== 8 && bitDepth !== 16) || interlace !== 0) {
    throw new Error(`仅支持 8/16 位非隔行扫描 PNG，当前 bitDepth=${bitDepth} interlace=${interlace}`);
  }

  const channels = CHANNELS_BY_COLOR_TYPE[colorType];
  if (channels === undefined) {
    throw new Error(`不支持的 PNG 颜色类型: ${colorType}`);
  }

  const bytesPerSample = bitDepth / 8;
  const bytesPerPixel = channels * bytesPerSample;
  const raw = inflateSync(Buffer.concat(idatChunks));
  const stride = width * bytesPerPixel;
  const pixels = Buffer.alloc(height * stride);
  let previous = Buffer.alloc(stride);
  let rawOffset = 0;

  for (let y = 0; y < height; y += 1) {
    const filter = raw[rawOffset];
    rawOffset += 1;
    const line = raw.subarray(rawOffset, rawOffset + stride);
    rawOffset += stride;
    const current = pixels.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x += 1) {
      const left = x >= bytesPerPixel ? current[x - bytesPerPixel] : 0;
      const up = previous[x];
      const upLeft = x >= bytesPerPixel ? previous[x - bytesPerPixel] : 0;
      let value = line[x];
      if (filter === 1) {
        value += left;
      } else if (filter === 2) {
        value += up;
      } else if (filter === 3) {
        value += (left + up) >> 1;
      } else if (filter === 4) {
        value += paeth(left, up, upLeft);
      }
      current[x] = value & 0xff;
    }
    previous = current;
  }

  return toRgba(width, height, channels, bitDepth, pixels);
}

/**
 * 编码 RGBA 图像为 PNG
 * @param image 待编码图像
 */
function encodePng(image: RgbaImage): Buffer {
  const stride = image.width * 4;
  const raw = Buffer.alloc(image.height * (stride + 1));
  for (let y = 0; y < image.height; y += 1) {
    raw[y * (stride + 1)] = 0;
    image.data.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(image.width, 0);
  header.writeUInt32BE(image.height, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    PNG_SIGNATURE,
    createChunk('IHDR', header),
    createChunk('IDAT', deflateSync(raw)),
    createChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * 组装一个带长度与 CRC 的 PNG 分块
 * @param type 分块类型
 * @param payload 分块内容
 */
function createChunk(type: string, payload: Buffer): Buffer {
  const typeBytes = Buffer.from(type, 'ascii');
  const chunk = Buffer.alloc(payload.length + 12);
  chunk.writeUInt32BE(payload.length, 0);
  typeBytes.copy(chunk, 4);
  payload.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(Buffer.concat([typeBytes, payload])), 8 + payload.length);
  return chunk;
}

/**
 * 计算非全透明像素的包围盒
 * @param image RGBA 图像
 */
function alphaBounds(image: RgbaImage): PixelBounds | null {
  let left = image.width;
  let top = image.height;
  let right = 0;
  let bottom = 0;

  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const alpha = image.data[(y * image.width + x) * 4 + 3];
      if (alpha === 0) {
        continue;
      }
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + 1);
      bottom = Math.max(bottom, y + 1);
    }
  }

  return right > left && bottom > top ? { left, top, right, bottom } : null;
}

/**
 * 合并两个像素包围盒
 * @param a 第一个包围盒
 * @param b 第二个包围盒
 */
function mergeBounds(a: PixelBounds, b: PixelBounds): PixelBounds {
  return {
    left: Math.min(a.left, b.left),
    top: Math.min(a.top, b.top),
    right: Math.max(a.right, b.right),
    bottom: Math.max(a.bottom, b.bottom),
  };
}

/**
 * 按包围盒裁切图像
 * @param image 源图像
 * @param bounds 裁切区域
 */
function cropImage(image: RgbaImage, bounds: PixelBounds): RgbaImage {
  const width = bounds.right - bounds.left;
  const height = bounds.bottom - bounds.top;
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const sourceStart = ((bounds.top + y) * image.width + bounds.left) * 4;
    image.data.copy(data, y * width * 4, sourceStart, sourceStart + width * 4);
  }
  return { width, height, data };
}

/**
 * 把源图像拷贝到目标图像的指定位置
 * @param target 目标图像
 * @param source 源图像
 * @param x 目标左上角 x
 * @param y 目标左上角 y
 */
function blit(target: RgbaImage, source: RgbaImage, x: number, y: number): void {
  const rowBytes = source.width * 4;
  for (let row = 0; row < source.height; row += 1) {
    const sourceStart = row * rowBytes;
    const targetStart = ((y + row) * target.width + x) * 4;
    source.data.copy(target.data, targetStart, sourceStart, sourceStart + rowBytes);
  }
}

/**
 * 列出包含 R 子目录的动作文件夹名
 * @param sourceRoot 动画源目录
 */
function listActionDirs(sourceRoot: string): string[] {
  return readdirSync(sourceRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(sourceRoot, entry.name, 'R')))
    .map((entry) => entry.name)
    .sort();
}

/**
 * 按帧号自然排序列出目录下的 PNG 文件
 * @param dir 帧目录
 */
function listFrameFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((file) => file.toLowerCase().endsWith('.png'))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

/**
 * 定位动作对应的法向图目录，兼容 `<动作>/R` 与旧版 `<动作>/<动作>R`
 * @param sourceRoot 动画源目录
 * @param action 动作 id
 */
function normalDirFor(sourceRoot: string, action: string): string {
  const actionRoot = join(sourceRoot, '..', 'normal', action);
  const legacyDir = join(actionRoot, `${action}R`);
  return existsSync(legacyDir) ? legacyDir : join(actionRoot, 'R');
}

/**
 * 按编号自然排序列出法向图文件
 * @param dir 法向图目录
 */
function listNormalFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((file) => /^normal\d+(\.png)?$/i.test(file))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

/**
 * 扫描动画源目录，裁切对齐后打包为图集 JSON 与 PNG
 * @param sourceRoot 动画源目录
 * @param atlasName 图集文件名，不含扩展名
 */
function buildAtlas(sourceRoot: string, atlasName: string): void {
  const actionNames = listActionDirs(sourceRoot);
  if (actionNames.length === 0) {
    throw new Error(`${sourceRoot} 下没有找到带 R 子目录的动作`);
  }

  /** 所有动作裁切后的帧 */
  const frames: FrameEntry[] = [];

  for (const action of actionNames) {
    const dir = join(sourceRoot, action, 'R');
    const files = listFrameFiles(dir);
    if (files.length === 0) {
      continue;
    }

    /** 动作内全部帧的原始像素 */
    const decoded = files.map((file) => ({
      file,
      image: decodePng(readFileSync(join(dir, file))),
    }));

    const frameWidth = decoded[0].image.width;
    const frameHeight = decoded[0].image.height;
    for (const { file, image } of decoded) {
      if (image.width !== frameWidth || image.height !== frameHeight) {
        throw new Error(`同一动作的帧尺寸必须一致: ${join(dir, file)}`);
      }
    }

    /** 动作内全部帧的合并包围盒，保证帧间对齐 */
    let union: PixelBounds | null = null;
    for (const { file, image } of decoded) {
      const bounds = alphaBounds(image);
      if (!bounds) {
        throw new Error(`帧完全透明: ${join(dir, file)}`);
      }
      union = union === null ? bounds : mergeBounds(union, bounds);
    }
    if (union === null) {
      continue;
    }

    /** 当前动作的稳定裁切区域 */
    const actionBounds = union;

    /** 横向轴心沿用画布中线，避免摆腿导致包围盒偏移 */
    const pivotX = frameWidth / 2 - actionBounds.left;

    /** 纵向轴心对齐包围盒底边，保证脚底贴地 */
    const pivotY = actionBounds.bottom - actionBounds.top;

    /** 与颜色帧一一对应的法向图，没有素材时为空 */
    let normals: RgbaImage[] = [];
    const normalDir = normalDirFor(sourceRoot, action);
    if (existsSync(normalDir)) {
      const normalFiles = listNormalFiles(normalDir);
      if (normalFiles.length !== files.length) {
        throw new Error(
          `${action} 的法向图帧数(${normalFiles.length})与颜色帧数(${files.length})不一致`,
        );
      }
      normals = normalFiles.map((file) => decodePng(readFileSync(join(normalDir, file))));
    }

    decoded.forEach(({ image }, index) => {
      frames.push({
        name: `${action}_${index}`,
        action,
        image: cropImage(image, actionBounds),
        normal: normals[index] ? cropImage(normals[index], actionBounds) : undefined,
        pivotX,
        pivotY,
      });
    });
  }

  if (frames.length === 0) {
    throw new Error(`${sourceRoot} 下没有找到 PNG 帧`);
  }

  /** 图集单元格宽度，取所有帧裁切宽度的最大值 */
  const cellWidth = Math.max(...frames.map((frame) => frame.image.width));

  /** 图集单元格高度，取所有帧裁切高度的最大值 */
  const cellHeight = Math.max(...frames.map((frame) => frame.image.height));

  /** 图集每行列数 */
  const columns = Math.min(MAX_COLUMNS, frames.length);

  /** 图集行数 */
  const rows = Math.ceil(frames.length / columns);

  /** 是否存在法向图帧 */
  const hasNormals = frames.some((frame) => frame.normal !== undefined);

  /** 合成后的图集图像 */
  const sheet: RgbaImage = {
    width: cellWidth * columns,
    height: cellHeight * rows,
    data: Buffer.alloc(cellWidth * columns * cellHeight * rows * 4),
  };

  /** 与颜色图集同布局的法向图集，仅在有法向数据时创建 */
  const normalSheet: RgbaImage | null = hasNormals
    ? {
        width: sheet.width,
        height: sheet.height,
        data: Buffer.alloc(sheet.data.length),
      }
    : null;

  /** 帧名到图集矩形的映射 */
  const metaFrames: Record<string, AtlasFrame> = {};

  frames.forEach((frame, index) => {
    const x = (index % columns) * cellWidth;
    const y = Math.floor(index / columns) * cellHeight;
    blit(sheet, frame.image, x, y);
    if (normalSheet && frame.normal) {
      blit(normalSheet, frame.normal, x, y);
    }
    metaFrames[frame.name] = {
      x,
      y,
      w: frame.image.width,
      h: frame.image.height,
      pivotX: frame.pivotX,
      pivotY: frame.pivotY,
    };
  });

  /** 图集元数据 */
  const meta: AtlasMeta = {
    image: `${atlasName}.png`,
    ...(hasNormals ? { normalImage: `${atlasName}_normal.png` } : {}),
    frameWidth: cellWidth,
    frameHeight: cellHeight,
    frames: metaFrames,
  };

  /** 图集输出目录 */
  const outputDir = join(process.cwd(), 'public', 'sprites');
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, `${atlasName}.png`), encodePng(sheet));
  if (normalSheet) {
    writeFileSync(join(outputDir, `${atlasName}_normal.png`), encodePng(normalSheet));
  }
  writeFileSync(join(outputDir, `${atlasName}.json`), `${JSON.stringify(meta, null, 2)}\n`);

  console.log(`图集已生成: public/sprites/${atlasName}.png (${sheet.width}x${sheet.height})`);
  if (normalSheet) {
    console.log(`法向图已生成: public/sprites/${atlasName}_normal.png`);
  }
  for (const action of actionNames) {
    const count = frames.filter((frame) => frame.action === action).length;
    if (count > 0) {
      console.log(`  ${action}: ${count} 帧`);
    }
  }
}

/** 图集源目录，默认为 sources/animations */
const sourceRoot = process.argv[2] ?? join(process.cwd(), 'sources', 'animations');

/** 图集文件名，默认为 fighterA */
const atlasName = process.argv[3] ?? 'fighterA';

buildAtlas(sourceRoot, atlasName);
