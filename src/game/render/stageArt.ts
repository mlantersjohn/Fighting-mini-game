import {
  DESIGN_HEIGHT,
  GROUND_SCREEN_Y,
  STAGE_HALF_WIDTH,
  VIEW_ZOOM,
} from '../core/constants';

/** 舞台默认随机种子，固定后每次开局生成同一张场景 */
export const STAGE_SEED = 0x0f3a71c9;

/** 各分层的视差系数，数值越大越靠近镜头 */
export const STAGE_PARALLAX = {
  /** 天空与月光，不随镜头移动 */
  sky: 0,
  /** 云层，缓慢漂移 */
  clouds: 0.03,
  /** 远景天际线 */
  far: 0.1,
  /** 中景楼群与霓虹牌 */
  mid: 0.22,
  /** 街面店铺与路灯 */
  street: 0.45,
  /** 地面，与角色同一平面 */
  ground: 1,
  /** 前景电缆与灯笼 */
  foreground: 1.12,
} as const;

/** 天空顶部色 */
const SKY_TOP = '#04070f';
/** 天空中段色 */
const SKY_MID = '#0a1422';
/** 天空靠近地平线的色 */
const SKY_HORIZON = '#233c52';
/** 远景楼体基色分量 */
const FAR_TONE = 7;
/** 中景楼体基色分量 */
const MID_TONE = 13;
/** 暖色窗光 */
const WARM_WINDOW = '#ffd08a';
/** 冷色窗光 */
const COOL_WINDOW = '#8fd6ff';
/** 灯牌青色 */
const NEON_CYAN = '#4fe8ff';
/** 灯牌品红 */
const NEON_PINK = '#ff5aa8';
/** 灯牌琥珀 */
const NEON_AMBER = '#ffb45c';

/** 霓虹灯牌，包含闪烁参数与地面倒影信息 */
export interface NeonSign {
  /** 中心相对设计画布中线的横向偏移，设计像素 */
  offsetX: number;
  /** 灯牌中心 y，设计像素 */
  y: number;
  /** 所属分层视差系数 */
  parallax: number;
  /** 带辉光的灯牌贴图 */
  image: HTMLCanvasElement;
  /** 闪烁相位，弧度 */
  phase: number;
  /** 闪烁频率，弧度/帧 */
  rate: number;
}

/** 地面倒影光源 */
export interface GlowSpec {
  /** 相对设计画布中线的横向偏移，设计像素 */
  offsetX: number;
  /** 视差系数 */
  parallax: number;
  /** 倒影颜色，rgba 三元组文本 */
  color: string;
  /** 倒影光带宽度，设计像素 */
  width: number;
  /** 闪烁相位，弧度 */
  phase: number;
  /** 基础强度 0~1 */
  strength: number;
}

/** 楼顶航空警示灯 */
export interface BlinkerSpec {
  /** 相对设计画布中线的横向偏移，设计像素 */
  offsetX: number;
  /** 灯点 y，设计像素 */
  y: number;
  /** 视差系数 */
  parallax: number;
  /** 闪烁相位，弧度 */
  phase: number;
  /** 闪烁频率，弧度/帧 */
  rate: number;
}

/** 单滴雨的循环参数 */
export interface RainDropSpec {
  /** 横向相位 0~1 */
  xSeed: number;
  /** 纵向相位 0~1 */
  ySeed: number;
  /** 横向速度，设计像素/秒 */
  vx: number;
  /** 纵向速度，设计像素/秒 */
  vy: number;
  /** 拖尾长度，设计像素 */
  length: number;
}

/** 单层雨 */
export interface RainLayerSpec {
  /** 视差系数 */
  parallax: number;
  /** 线的透明度 */
  alpha: number;
  /** 线宽，设计像素 */
  width: number;
  /** 是否绘制在角色之上 */
  front: boolean;
  /** 雨滴参数集合 */
  drops: RainDropSpec[];
}

/** 地面积水涟漪 */
export interface SplashSpec {
  /** 横向位置 0~1，按设计宽度归一 */
  xNorm: number;
  /** 涟漪中心 y，设计像素 */
  y: number;
  /** 最大半径，设计像素 */
  radius: number;
  /** 完整扩散周期，帧 */
  period: number;
  /** 相位 0~1 */
  phase: number;
}

/** 地面蒸汽口 */
export interface SteamSpec {
  /** 相对设计画布中线的横向偏移，设计像素 */
  offsetX: number;
  /** 蒸汽口 y，设计像素 */
  y: number;
  /** 相位 0~1 */
  phase: number;
  /** 单团蒸汽上升周期，帧 */
  period: number;
  /** 强度 0~1 */
  strength: number;
}

/** 闪电折线上的一个点 */
export interface BoltPoint {
  /** 相对设计画布中线的横向偏移，设计像素 */
  offsetX: number;
  /** 纵坐标，设计像素 */
  y: number;
}

/** 一次闪电 */
export interface StrikeSpec {
  /** 周期内的起始帧 */
  frame: number;
  /** 强度 0~1 */
  strength: number;
  /** 主放电折线 */
  bolt: BoltPoint[];
}

/** 雷暴循环参数 */
export interface StormSpec {
  /** 循环总帧数 */
  cycle: number;
  /** 周期内的全部闪电 */
  strikes: StrikeSpec[];
}

/** 程序化舞台的全部静态资源与动态参数 */
export interface StageArt {
  /** 生成时的设计宽度 */
  designWidth: number;
  /** 天空画布 */
  sky: HTMLCanvasElement;
  /** 月亮相对设计中线的横向偏移，设计像素 */
  moonOffsetX: number;
  /** 可横向平铺的云层画布 */
  clouds: HTMLCanvasElement;
  /** 远景天际线画布 */
  far: HTMLCanvasElement;
  /** 中景楼群画布 */
  mid: HTMLCanvasElement;
  /** 街面店铺画布 */
  street: HTMLCanvasElement;
  /** 中央压暗画布 */
  shade: HTMLCanvasElement;
  /** 地面画布 */
  ground: HTMLCanvasElement;
  /** 暗角画布 */
  vignette: HTMLCanvasElement;
  /** 霓虹灯牌集合 */
  signs: NeonSign[];
  /** 地面倒影光源集合 */
  glows: GlowSpec[];
  /** 楼顶警示灯集合 */
  blinkers: BlinkerSpec[];
  /** 雨层集合 */
  rain: RainLayerSpec[];
  /** 涟漪集合 */
  splashes: SplashSpec[];
  /** 蒸汽口集合 */
  steam: SteamSpec[];
  /** 可复用的蒸汽团贴图 */
  steamPuff: HTMLCanvasElement;
  /** 雷暴参数 */
  storm: StormSpec;
}

/**
 * 创建离屏画布
 * @param width 画布宽度，设计像素
 * @param height 画布高度，设计像素
 */
function createCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  /** 离屏画布 */
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  /** 画布上下文 */
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法创建离屏画布上下文');
  }
  return { canvas, ctx };
}

/**
 * 创建可复现的 32 位伪随机数生成器
 * @param seed 随机种子
 */
function createRandom(seed: number): () => number {
  /** 内部状态 */
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    /** 混淆中间量 */
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 将 #rrggbb 颜色转成 rgba 用的三元组文本
 * @param hex 十六进制颜色
 */
function hexToRgb(hex: string): string {
  /** 颜色数值 */
  const value = Number.parseInt(hex.slice(1), 16);
  /** 红色分量 */
  const r = (value >> 16) & 0xff;
  /** 绿色分量 */
  const g = (value >> 8) & 0xff;
  /** 蓝色分量 */
  const b = value & 0xff;
  return `${r}, ${g}, ${b}`;
}

/**
 * 在楼体上铺一层随机亮窗
 * @param ctx 目标画布上下文
 * @param rand 随机数生成器
 * @param x 楼体左上角 x
 * @param y 楼体左上角 y
 * @param width 楼体宽度
 * @param height 楼体高度
 * @param density 亮窗概率 0~1
 * @param cellW 窗户水平间距
 * @param cellH 窗户垂直间距
 * @param maxAlpha 单窗最大透明度
 */
function drawWindows(
  ctx: CanvasRenderingContext2D,
  rand: () => number,
  x: number,
  y: number,
  width: number,
  height: number,
  density: number,
  cellW: number,
  cellH: number,
  maxAlpha: number,
): void {
  ctx.save();
  /** 窗户列数 */
  const cols = Math.max(1, Math.floor((width - 10) / cellW));
  /** 窗户行数 */
  const rows = Math.max(1, Math.floor((height - 12) / cellH));
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (rand() > density) {
        continue;
      }
      /** 窗光冷暖色 */
      const lit = rand() < 0.62 ? WARM_WINDOW : COOL_WINDOW;
      ctx.fillStyle = lit;
      ctx.globalAlpha = (0.3 + rand() * 0.7) * maxAlpha;
      ctx.fillRect(x + 6 + col * cellW, y + 8 + row * cellH, cellW * 0.32, cellH * 0.4);
    }
  }
  ctx.restore();
}

/**
 * 绘制一朵可跨边平铺的云
 * @param ctx 目标画布上下文
 * @param cx 云心 x
 * @param cy 云心 y
 * @param rx 水平半径
 * @param ry 垂直半径
 * @param alpha 云体透明度
 */
function drawCloudBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  /** 云体径向渐变 */
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  grad.addColorStop(0, `rgba(96, 122, 156, ${alpha})`);
  grad.addColorStop(0.55, `rgba(88, 112, 146, ${alpha * 0.6})`);
  grad.addColorStop(1, 'rgba(80, 104, 138, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 生成天空、月光与地平线光污染
 * @param width 天空画布宽度
 * @param rand 随机数生成器
 */
function buildSky(width: number, rand: () => number): {
  canvas: HTMLCanvasElement;
  moonX: number;
} {
  const { canvas, ctx } = createCanvas(width, DESIGN_HEIGHT);
  /** 天空主渐变 */
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_SCREEN_Y);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(0.55, SKY_MID);
  sky.addColorStop(1, SKY_HORIZON);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, DESIGN_HEIGHT);

  /** 月亮横向位置 */
  const moonX = width * (0.58 + rand() * 0.14);
  /** 月亮纵向位置 */
  const moonY = 140 + rand() * 50;
  /** 月光晕渐变 */
  const halo = ctx.createRadialGradient(moonX, moonY, 0, moonX, moonY, 150);
  halo.addColorStop(0, 'rgba(200, 222, 255, 0.30)');
  halo.addColorStop(0.35, 'rgba(150, 180, 230, 0.10)');
  halo.addColorStop(1, 'rgba(120, 150, 210, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 150, moonY - 150, 300, 300);
  ctx.fillStyle = 'rgba(218, 232, 255, 0.75)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 33, 0, Math.PI * 2);
  ctx.fill();

  /** 地平线光污染渐变 */
  const haze = ctx.createLinearGradient(0, GROUND_SCREEN_Y - 220, 0, GROUND_SCREEN_Y);
  haze.addColorStop(0, 'rgba(40, 70, 110, 0)');
  haze.addColorStop(0.65, 'rgba(58, 92, 132, 0.18)');
  haze.addColorStop(1, 'rgba(118, 120, 152, 0.22)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, GROUND_SCREEN_Y - 220, width, 220);
  return { canvas, moonX };
}

/**
 * 生成可横向平铺的云层
 * @param tileWidth 平铺宽度
 * @param rand 随机数生成器
 */
function buildClouds(tileWidth: number, rand: () => number): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(tileWidth, DESIGN_HEIGHT);
  /** 云团数量 */
  const count = 18;
  for (let i = 0; i < count; i += 1) {
    /** 云心 x */
    const cx = rand() * tileWidth;
    /** 云心 y */
    const cy = 30 + rand() * 330;
    /** 水平半径 */
    const rx = 60 + rand() * 150;
    /** 垂直半径 */
    const ry = 16 + rand() * 34;
    /** 云体透明度 */
    const alpha = 0.05 + rand() * 0.07;
    drawCloudBlob(ctx, cx, cy, rx, ry, alpha);
    if (cx - rx < 0) {
      drawCloudBlob(ctx, cx + tileWidth, cy, rx, ry, alpha);
    }
    if (cx + rx > tileWidth) {
      drawCloudBlob(ctx, cx - tileWidth, cy, rx, ry, alpha);
    }
  }
  return canvas;
}

/**
 * 绘制灯牌里的抽象霓虹图案
 * @param ctx 目标画布上下文
 * @param width 灯牌宽度
 * @param height 灯牌高度
 * @param pattern 图案编号 0~3
 */
function drawSignPattern(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pattern: number,
): void {
  /** 灯牌水平中心 */
  const cx = width / 2;
  /** 灯牌垂直中心 */
  const cy = height / 2;
  ctx.lineWidth = 2.2;
  if (pattern === 0) {
    /** 三根高低不一的竖条 */
    const bars = [0.62, 0.94, 0.46];
    for (let i = 0; i < bars.length; i += 1) {
      /** 单根竖条高度 */
      const barHeight = (height - 34) * bars[i];
      ctx.fillRect(cx - 9 + i * 9 - 2.5, cy - barHeight / 2, 5, barHeight);
    }
  } else if (pattern === 1) {
    for (let i = 0; i < 3; i += 1) {
      /** 菱形中心 y */
      const y = 24 + i * ((height - 48) / 2);
      ctx.beginPath();
      ctx.moveTo(cx, y - 9);
      ctx.lineTo(cx + 9, y);
      ctx.lineTo(cx, y + 9);
      ctx.lineTo(cx - 9, y);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (pattern === 2) {
    for (let i = 0; i < 4; i += 1) {
      /** 短横杠中心 y */
      const y = 24 + i * ((height - 48) / 3);
      /** 短横杠宽度，交错长短 */
      const barWidth = i % 2 === 0 ? 18 : 12;
      ctx.fillRect(cx - barWidth / 2, y, barWidth, 5);
    }
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy - 8, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - 8, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillRect(cx - 9, cy + 14, 18, 5);
  }
}

/**
 * 生成一块带辉光的几何霓虹灯牌
 * @param width 灯牌宽度
 * @param height 灯牌高度
 * @param color 霓虹主色
 * @param pattern 图案编号 0~3
 */
function createSignTexture(
  width: number,
  height: number,
  color: string,
  pattern: number,
): HTMLCanvasElement {
  /** 灯牌四周为辉光预留的内边距 */
  const pad = 20;
  const { canvas, ctx } = createCanvas(width + pad * 2, height + pad * 2);
  ctx.save();
  ctx.translate(pad, pad);

  ctx.fillStyle = 'rgba(5, 9, 16, 0.9)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.08;
  ctx.fillRect(2, 2, width - 4, height - 4);
  ctx.globalAlpha = 1;

  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(1.5, 1.5, width - 3, height - 3);
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1;
  ctx.strokeRect(6.5, 6.5, width - 13, height - 13);
  ctx.globalAlpha = 1;

  ctx.fillStyle = color;
  ctx.shadowBlur = 10;
  drawSignPattern(ctx, width, height, pattern);

  ctx.restore();
  return canvas;
}

/**
 * 生成远景天际线
 * @param width 画布宽度
 * @param rand 随机数生成器
 * @param blinkers 警示灯收集器
 */
function buildFar(
  width: number,
  rand: () => number,
  blinkers: BlinkerSpec[],
): HTMLCanvasElement {
  /** 远景基准线，略高于地面形成纵深 */
  const baseY = GROUND_SCREEN_Y - 34;
  const { canvas, ctx } = createCanvas(width, DESIGN_HEIGHT);
  /** 当前楼体左边界 */
  let x = -20;
  while (x < width + 20) {
    /** 楼体宽度 */
    const bw = 46 + rand() * 78;
    /** 楼体高度 */
    const bh = 150 + rand() * 170;
    /** 楼体顶部 y */
    const top = baseY - bh;
    /** 楼体色调分量 */
    const tone = FAR_TONE + Math.floor(rand() * 8);
    ctx.fillStyle = `rgb(${tone}, ${tone + 9}, ${tone + 20})`;
    ctx.fillRect(x, top, bw, bh);
    ctx.fillStyle = 'rgba(96, 140, 188, 0.10)';
    ctx.fillRect(x, top, bw, 1);
    drawWindows(ctx, rand, x, top, bw, bh, 0.10, 12, 14, 0.5);

    if (rand() < 0.3) {
      /** 天线高度 */
      const mast = 18 + rand() * 42;
      /** 天线横向位置 */
      const mastX = x + bw * 0.3;
      ctx.fillStyle = `rgb(${tone}, ${tone + 9}, ${tone + 20})`;
      ctx.fillRect(mastX, top - mast, 2, mast);
      if (rand() < 0.6) {
        blinkers.push({
          offsetX: mastX - width / 2,
          y: top - mast,
          parallax: STAGE_PARALLAX.far,
          phase: rand() * Math.PI * 2,
          rate: 0.035 + rand() * 0.03,
        });
      }
    }
    x += bw + 3 + rand() * 9;
  }
  return canvas;
}

/**
 * 在楼体立面上绘制一段消防梯剪影
 * @param ctx 目标画布上下文
 * @param x 消防梯左边界
 * @param top 楼体顶部 y
 * @param width 消防梯宽度
 * @param height 楼体高度
 */
function drawFireEscape(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  width: number,
  height: number,
): void {
  /** 楼层数量 */
  const floors = 3;
  /** 平台间距 */
  const gap = Math.min(54, (height - 70) / floors);
  ctx.save();
  ctx.strokeStyle = 'rgba(86, 120, 160, 0.32)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < floors; i += 1) {
    /** 平台 y */
    const y = top + 50 + i * gap;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.stroke();
    for (let bar = 0; bar <= 4; bar += 1) {
      /** 栏杆横坐标 */
      const barX = x + (width * bar) / 4;
      ctx.beginPath();
      ctx.moveTo(barX, y);
      ctx.lineTo(barX, y - 11);
      ctx.stroke();
    }
    if (i < floors - 1) {
      ctx.beginPath();
      ctx.moveTo(x + width * 0.18, y);
      ctx.lineTo(x + width * 0.82, y + gap);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * 生成中景楼群与霓虹灯牌
 * @param designWidth 设计宽度
 * @param width 画布宽度
 * @param rand 随机数生成器
 * @param signs 霓虹灯牌收集器
 * @param glows 倒影光源收集器
 * @param blinkers 警示灯收集器
 */
function buildMid(
  designWidth: number,
  width: number,
  rand: () => number,
  signs: NeonSign[],
  glows: GlowSpec[],
  blinkers: BlinkerSpec[],
): HTMLCanvasElement {
  /** 中景基准线 */
  const baseY = GROUND_SCREEN_Y;
  const { canvas, ctx } = createCanvas(width, DESIGN_HEIGHT);
  /** 当前楼体左边界 */
  let x = -30;
  while (x < width + 30) {
    /** 楼体宽度 */
    const bw = 96 + rand() * 96;
    /** 楼体高度 */
    const bh = 190 + rand() * 170;
    /** 楼体顶部 y */
    const top = baseY - bh;
    /** 楼体色调分量 */
    const tone = MID_TONE + Math.floor(rand() * 9);
    ctx.fillStyle = `rgb(${tone}, ${tone + 10}, ${tone + 22})`;
    ctx.fillRect(x, top, bw, bh);
    ctx.fillStyle = 'rgba(112, 165, 214, 0.18)';
    ctx.fillRect(x, top, 1, bh);
    ctx.fillRect(x, top, bw, 1);
    drawWindows(ctx, rand, x, top, bw, bh, 0.26, 16, 18, 0.9);

    /** 立面细节选择 */
    const detail = rand();
    if (detail < 0.26) {
      drawFireEscape(ctx, x + bw * 0.16, top, bw * 0.68, bh);
    } else if (detail < 0.52) {
      ctx.fillStyle = 'rgba(80, 115, 155, 0.22)';
      ctx.fillRect(x + bw - 10, top + 8, 2, bh - 16);
      for (let bracket = 0; bracket < 4; bracket += 1) {
        ctx.fillRect(x + bw - 12, top + 20 + bracket * (bh / 4), 6, 1.5);
      }
    }
    if (rand() < 0.55) {
      /** 屋顶女儿墙 */
      ctx.fillStyle = 'rgba(95, 140, 190, 0.16)';
      ctx.fillRect(x, top - 3, bw, 3);
    }
    if (rand() < 0.45) {
      /** 空调外机 */
      ctx.fillStyle = 'rgba(16, 24, 38, 0.9)';
      ctx.fillRect(x + 8 + rand() * (bw - 36), top + 30 + rand() * 70, 15, 9);
    }
    if (rand() < 0.16) {
      /** 屋顶灯箱宽度 */
      const boardW = 44 + rand() * 26;
      /** 屋顶灯箱高度 */
      const boardH = 20 + rand() * 10;
      /** 屋顶灯箱左上角 x */
      const boardX = x + bw * 0.15;
      /** 屋顶灯箱左上角 y */
      const boardY = top - 32 - boardH;
      ctx.fillStyle = '#060b15';
      ctx.fillRect(boardX, boardY, boardW, boardH);
      ctx.save();
      ctx.shadowColor = NEON_CYAN;
      ctx.shadowBlur = 8;
      ctx.strokeStyle = 'rgba(120, 226, 255, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(boardX + 1, boardY + 1, boardW - 2, boardH - 2);
      ctx.fillStyle = 'rgba(120, 226, 255, 0.55)';
      ctx.fillRect(boardX + 6, boardY + 7, boardW - 12, 3);
      ctx.fillRect(boardX + 6, boardY + 14, boardW * 0.55, 3);
      ctx.restore();
      ctx.fillStyle = 'rgba(70, 100, 140, 0.30)';
      ctx.fillRect(boardX + 6, boardY + boardH, 2, 10);
      ctx.fillRect(boardX + boardW - 8, boardY + boardH, 2, 10);
    }

    if (rand() < 0.4) {
      /** 屋顶水箱宽度 */
      const tankW = 12 + rand() * 14;
      ctx.fillStyle = `rgb(${tone}, ${tone + 10}, ${tone + 22})`;
      ctx.fillRect(x + bw * 0.55, top - 14, tankW, 14);
    }
    if (rand() < 0.35) {
      /** 天线高度 */
      const mast = 24 + rand() * 40;
      /** 天线横向位置 */
      const mastX = x + bw * 0.6;
      ctx.fillStyle = `rgb(${tone}, ${tone + 10}, ${tone + 22})`;
      ctx.fillRect(mastX, top - mast, 2, mast);
      blinkers.push({
        offsetX: mastX - width / 2,
        y: top - mast,
        parallax: STAGE_PARALLAX.mid,
        phase: rand() * Math.PI * 2,
        rate: 0.03 + rand() * 0.025,
      });
    }
    x += bw + rand() * 16;
  }

  /** 灯牌布点：集中在两侧，避开场地中线 */
  const plan = [
    { fraction: 0.135, color: NEON_CYAN, height: 136, pattern: 0 },
    { fraction: 0.215, color: NEON_PINK, height: 152, pattern: 1 },
    { fraction: 0.785, color: NEON_AMBER, height: 146, pattern: 2 },
    { fraction: 0.865, color: NEON_CYAN, height: 128, pattern: 3 },
  ];
  for (let i = 0; i < plan.length; i += 1) {
    /** 灯牌宽度 */
    const signWidth = 32 + rand() * 12;
    /** 灯牌贴图 */
    const image = createSignTexture(signWidth, plan[i].height, plan[i].color, plan[i].pattern);
    /** 灯牌中心相对设计中线的偏移 */
    const offsetX = (plan[i].fraction - 0.5) * designWidth;
    /** 灯牌中心 y */
    const centerY = 410 + rand() * 40;
    /** 灯牌中心在画布上的 x */
    const centerX = width / 2 + offsetX;
    /** 灯牌贴图在画布上的左上角 */
    const drawX = centerX - image.width / 2;
    /** 灯牌贴图在画布上的左上角 y */
    const drawY = centerY - image.height / 2;
    ctx.fillStyle = '#05090f';
    ctx.fillRect(drawX + 20, drawY + image.height / 2, 4, 60);
    /** 灯牌照在楼体上的环境光 */
    const wash = ctx.createRadialGradient(centerX, centerY, 8, centerX, centerY, 160);
    wash.addColorStop(0, `rgba(${hexToRgb(plan[i].color)}, 0.17)`);
    wash.addColorStop(0.5, `rgba(${hexToRgb(plan[i].color)}, 0.06)`);
    wash.addColorStop(1, `rgba(${hexToRgb(plan[i].color)}, 0)`);
    ctx.fillStyle = wash;
    ctx.fillRect(centerX - 160, centerY - 160, 320, 320);
    ctx.drawImage(image, drawX, drawY);

    /** 灯牌向下的墙面溢光 */
    const spill = ctx.createLinearGradient(
      0,
      centerY + plan[i].height / 2,
      0,
      centerY + plan[i].height / 2 + 72,
    );
    spill.addColorStop(0, `rgba(${hexToRgb(plan[i].color)}, 0.12)`);
    spill.addColorStop(1, `rgba(${hexToRgb(plan[i].color)}, 0)`);
    ctx.fillStyle = spill;
    ctx.fillRect(
      centerX - signWidth * 0.9,
      centerY + plan[i].height / 2,
      signWidth * 1.8,
      72,
    );

    /** 闪烁相位 */
    const phase = rand() * Math.PI * 2;
    signs.push({
      offsetX,
      y: centerY,
      parallax: STAGE_PARALLAX.mid,
      image,
      phase,
      rate: 0.05 + rand() * 0.04,
    });
    glows.push({
      offsetX,
      parallax: STAGE_PARALLAX.mid,
      color: hexToRgb(plan[i].color),
      width: signWidth * 1.15,
      phase,
      strength: 0.65,
    });
  }
  return canvas;
}

/**
 * 绘制一盏路灯与光锥
 * @param ctx 目标画布上下文
 * @param x 灯柱底部 x
 * @param baseY 地面线 y
 * @param dir 横臂朝向 1 或 -1
 */
function drawLampPost(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  dir: number,
): void {
  /** 灯柱高度 */
  const poleHeight = 186;
  /** 灯头横向位置 */
  const headX = x + dir * 24;
  /** 灯头纵向位置 */
  const headY = baseY - poleHeight;
  ctx.fillStyle = '#05090f';
  ctx.fillRect(x - 2, baseY - poleHeight, 4, poleHeight);
  ctx.fillRect(x - 2, headY, dir * 26, 4);
  ctx.fillStyle = 'rgba(110, 160, 210, 0.18)';
  ctx.fillRect(x - 2, baseY - poleHeight, 1, poleHeight);

  /** 灯头光晕 */
  const glow = ctx.createRadialGradient(headX, headY, 0, headX, headY, 44);
  glow.addColorStop(0, 'rgba(255, 220, 160, 0.65)');
  glow.addColorStop(0.3, 'rgba(255, 196, 126, 0.28)');
  glow.addColorStop(1, 'rgba(255, 180, 110, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(headX - 44, headY - 44, 88, 88);

  ctx.fillStyle = '#0a0f16';
  ctx.fillRect(headX - 6, headY - 2, 12, 4);
  ctx.fillStyle = 'rgba(255, 230, 180, 0.9)';
  ctx.fillRect(headX - 4, headY - 1, 8, 2);

  ctx.beginPath();
  ctx.moveTo(headX - 8, headY + 2);
  ctx.lineTo(headX + 8, headY + 2);
  ctx.lineTo(headX + 62, baseY);
  ctx.lineTo(headX - 62, baseY);
  ctx.closePath();
  /** 下泄光锥渐变 */
  const cone = ctx.createLinearGradient(0, headY, 0, baseY);
  cone.addColorStop(0, 'rgba(255, 200, 136, 0.16)');
  cone.addColorStop(1, 'rgba(255, 186, 120, 0.04)');
  ctx.fillStyle = cone;
  ctx.fill();
}

/**
 * 生成街面店铺、路灯与店铺光源
 * @param designWidth 设计宽度
 * @param width 画布宽度
 * @param rand 随机数生成器
 * @param glows 倒影光源收集器
 */
function buildStreet(
  designWidth: number,
  width: number,
  rand: () => number,
  glows: GlowSpec[],
): HTMLCanvasElement {
  /** 街面基准线 */
  const baseY = GROUND_SCREEN_Y;
  const { canvas, ctx } = createCanvas(width, DESIGN_HEIGHT);
  /** 当前店铺左边界 */
  let x = -20;
  while (x < width + 20) {
    /** 店铺宽度 */
    const bw = 120 + rand() * 90;
    /** 店铺高度 */
    const bh = 88 + rand() * 52;
    /** 店铺顶部 y */
    const top = baseY - bh;
    /** 与设计中线的距离，用于区分亮暗 */
    const centerDistance = Math.abs(x + bw / 2 - width / 2);
    /** 侧边店铺更亮，中央保持压暗 */
    const bright = centerDistance > 320;
    ctx.fillStyle = bright ? '#121b2a' : '#0b111c';
    ctx.fillRect(x, top, bw, bh);
    ctx.fillStyle = bright ? 'rgba(110, 150, 200, 0.12)' : 'rgba(90, 120, 160, 0.06)';
    ctx.fillRect(x, top, bw, 3);

    if (rand() < 0.55) {
      ctx.fillStyle = 'rgba(90, 120, 150, 0.10)';
      for (let line = 0; line < 6; line += 1) {
        ctx.fillRect(x + 8, top + 18 + line * 10, bw - 16, 1);
      }
    } else {
      ctx.fillStyle = 'rgba(255, 196, 120, 0.16)';
      ctx.fillRect(x + 10, top + 20, bw - 20, bh * 0.34);
      ctx.fillStyle = 'rgba(10, 16, 26, 0.5)';
      for (let mullion = 1; mullion < 4; mullion += 1) {
        ctx.fillRect(x + 10 + ((bw - 20) * mullion) / 4, top + 20, 2, bh * 0.34);
      }
      ctx.fillStyle = 'rgba(6, 10, 18, 0.6)';
      ctx.fillRect(x + bw * 0.42, top + 20, bw * 0.16, bh * 0.34);
    }

    if (bright && rand() < 0.5) {
      /** 门头灯条颜色 */
      const barColor = rand() < 0.5 ? NEON_PINK : NEON_AMBER;
      /** 门头灯条中心 x */
      const barX = x + bw * 0.5;
      ctx.save();
      ctx.shadowColor = barColor;
      ctx.shadowBlur = 8;
      ctx.fillStyle = barColor;
      ctx.globalAlpha = 0.7;
      ctx.fillRect(barX - 12, top + 16, 24, 3);
      ctx.restore();
      glows.push({
        offsetX: barX - width / 2,
        parallax: STAGE_PARALLAX.street,
        color: hexToRgb(barColor),
        width: 18,
        phase: rand() * Math.PI * 2,
        strength: 0.35,
      });
    }

    if (bright && rand() < 0.6) {
      /** 雨棚主色 */
      const awning = rand() < 0.5 ? '#5a2a35' : '#2c4a44';
      ctx.fillStyle = awning;
      ctx.fillRect(x + 4, top + 10, bw - 8, 8);
    }
    x += bw + rand() * 10;
  }

  ctx.fillStyle = '#0d1624';
  ctx.fillRect(0, baseY - 6, width, 6);
  ctx.fillStyle = 'rgba(120, 205, 240, 0.10)';
  ctx.fillRect(0, baseY - 6, width, 1);

  /** 路灯所在的设计比例位置 */
  const lampFractions = [0.18, 0.82];
  for (let i = 0; i < lampFractions.length; i += 1) {
    /** 路灯横向位置 */
    const localX = width / 2 + (lampFractions[i] - 0.5) * designWidth;
    /** 横臂朝向中线 */
    const dir = lampFractions[i] < 0.5 ? 1 : -1;
    drawLampPost(ctx, localX, baseY, dir);
    glows.push({
      offsetX: (lampFractions[i] - 0.5) * designWidth,
      parallax: STAGE_PARALLAX.street,
      color: '255, 196, 128',
      width: 92,
      phase: rand() * Math.PI * 2,
      strength: 0.75,
    });
  }

  /** 自动售货机所在的设计比例位置 */
  const vendingFractions = [0.1, 0.9];
  for (let i = 0; i < vendingFractions.length; i += 1) {
    /** 自动售货机横向位置 */
    const machineX = width / 2 + (vendingFractions[i] - 0.5) * designWidth;
    drawVendingMachine(ctx, machineX, baseY);
    glows.push({
      offsetX: (vendingFractions[i] - 0.5) * designWidth,
      parallax: STAGE_PARALLAX.street,
      color: '120, 220, 255',
      width: 26,
      phase: rand() * Math.PI * 2,
      strength: 0.5,
    });
  }
  return canvas;
}

/**
 * 绘制一台自动售货机
 * @param ctx 目标画布上下文
 * @param x 机器中心 x
 * @param baseY 地面线 y
 */
function drawVendingMachine(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
): void {
  /** 机器宽度 */
  const w = 20;
  /** 机器高度 */
  const h = 32;
  ctx.fillStyle = '#0a111c';
  ctx.fillRect(x - w / 2, baseY - h - 4, w, h);
  ctx.fillStyle = 'rgba(130, 225, 255, 0.7)';
  ctx.fillRect(x - w / 2 + 3, baseY - h, w - 6, 17);
  ctx.fillStyle = 'rgba(8, 18, 28, 0.75)';
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      ctx.fillRect(x - w / 2 + 4 + col * 5, baseY - h + 2 + row * 7, 3, 4);
    }
  }
  ctx.fillStyle = 'rgba(70, 120, 160, 0.5)';
  ctx.fillRect(x - w / 2 + 3, baseY - 11, w - 6, 3);
}

/**
 * 绘制一处积水
 * @param ctx 目标画布上下文
 * @param rand 随机数生成器
 * @param x 积水中心 x
 * @param y 积水中心 y
 */
function drawPuddle(
  ctx: CanvasRenderingContext2D,
  rand: () => number,
  x: number,
  y: number,
): void {
  /** 积水横向半径 */
  const rx = 18 + rand() * 44;
  /** 积水纵向半径 */
  const ry = rx * (0.22 + rand() * 0.12);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  /** 积水内部渐变 */
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  grad.addColorStop(0, 'rgba(14, 26, 42, 0.85)');
  grad.addColorStop(0.7, 'rgba(12, 22, 36, 0.55)');
  grad.addColorStop(1, 'rgba(10, 18, 30, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 176, 228, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 0.92, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.restore();
}

/**
 * 绘制中央场地圆环标记
 * @param ctx 目标画布上下文
 * @param centerX 场地中线 x
 */
function drawArenaMark(ctx: CanvasRenderingContext2D, centerX: number): void {
  /** 圆环中心 y */
  const markY = GROUND_SCREEN_Y + 44;
  ctx.save();
  ctx.strokeStyle = 'rgba(110, 175, 235, 0.10)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(centerX, markY, 236, 30, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110, 175, 235, 0.07)';
  ctx.beginPath();
  ctx.ellipse(centerX, markY, 150, 19, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(120, 190, 245, 0.10)';
  for (let i = 0; i < 8; i += 1) {
    /** 刻度方位角 */
    const angle = (i / 8) * Math.PI * 2;
    /** 刻度 x */
    const tickX = centerX + Math.cos(angle) * 236;
    /** 刻度 y */
    const tickY = markY + Math.sin(angle) * 30;
    ctx.fillRect(tickX - 1.5, tickY - 1.5, 3, 3);
  }
  ctx.restore();
}

/**
 * 绘制一个井盖
 * @param ctx 目标画布上下文
 * @param x 井盖中心 x
 * @param y 井盖中心 y
 */
function drawManhole(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.34);
  ctx.fillStyle = 'rgba(11, 19, 31, 0.92)';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 180, 228, 0.12)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(100, 145, 190, 0.10)';
  ctx.lineWidth = 1;
  for (let line = -10; line <= 10; line += 5) {
    ctx.beginPath();
    ctx.moveTo(line, -10);
    ctx.lineTo(line, 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, line);
    ctx.lineTo(10, line);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 绘制一个排水篦子
 * @param ctx 目标画布上下文
 * @param x 篦子中心 x
 * @param y 篦子中心 y
 */
function drawGrate(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  /** 篦子宽度 */
  const w = 24;
  ctx.fillStyle = 'rgba(8, 14, 24, 0.9)';
  ctx.fillRect(x - w / 2, y - 3, w, 6);
  ctx.fillStyle = 'rgba(110, 160, 210, 0.12)';
  for (let slot = 0; slot < 5; slot += 1) {
    ctx.fillRect(x - w / 2 + 3 + slot * 4, y - 2, 2, 4);
  }
}

/**
 * 生成湿地面、积水、场地标记与边界光圈
 * @param width 画布宽度
 * @param rand 随机数生成器
 */
function buildGround(width: number, rand: () => number): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(width, DESIGN_HEIGHT);
  /** 地面主渐变 */
  const ground = ctx.createLinearGradient(0, GROUND_SCREEN_Y, 0, DESIGN_HEIGHT);
  ground.addColorStop(0, '#0e1726');
  ground.addColorStop(0.45, '#0a111d');
  ground.addColorStop(1, '#05080f');
  ctx.fillStyle = ground;
  ctx.fillRect(0, GROUND_SCREEN_Y, width, DESIGN_HEIGHT - GROUND_SCREEN_Y);

  ctx.fillStyle = 'rgba(120, 176, 228, 0.28)';
  ctx.fillRect(0, GROUND_SCREEN_Y, width, 1.5);
  /** 地平线内侧柔光，强调湿地面 */
  const rimGlow = ctx.createLinearGradient(0, GROUND_SCREEN_Y, 0, GROUND_SCREEN_Y + 26);
  rimGlow.addColorStop(0, 'rgba(100, 160, 220, 0.10)');
  rimGlow.addColorStop(1, 'rgba(100, 160, 220, 0)');
  ctx.fillStyle = rimGlow;
  ctx.fillRect(0, GROUND_SCREEN_Y, width, 26);

  for (let i = 0; i < 22; i += 1) {
    /** 湿面反光条纹 x */
    const x = rand() * width;
    /** 湿面反光条纹 y */
    const y = GROUND_SCREEN_Y + 8 + rand() * 84;
    /** 湿面反光条纹宽度 */
    const w = 30 + rand() * 130;
    ctx.fillStyle = `rgba(120, 170, 220, ${0.015 + rand() * 0.03})`;
    ctx.fillRect(x, y, w, 1);
  }

  for (let i = 0; i < 7; i += 1) {
    drawPuddle(ctx, rand, rand() * width, GROUND_SCREEN_Y + 16 + rand() * 70);
  }

  for (let i = 0; i < 460; i += 1) {
    /** 沥青颗粒 x */
    const grainX = rand() * width;
    /** 沥青颗粒 y */
    const grainY = GROUND_SCREEN_Y + 4 + rand() * 96;
    ctx.fillStyle = `rgba(150, 190, 230, ${0.012 + rand() * 0.025})`;
    ctx.fillRect(grainX, grainY, 1, 1);
  }

  for (let i = 0; i < 5; i += 1) {
    /** 裂缝起点 x */
    let crackX = rand() * width;
    /** 裂缝起点 y */
    let crackY = GROUND_SCREEN_Y + 20 + rand() * 70;
    ctx.strokeStyle = 'rgba(130, 175, 220, 0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(crackX, crackY);
    for (let segment = 0; segment < 3; segment += 1) {
      crackX += (rand() - 0.5) * 26;
      crackY += 4 + rand() * 8;
      ctx.lineTo(crackX, crackY);
    }
    ctx.stroke();
  }

  drawManhole(ctx, width / 2 + 138, GROUND_SCREEN_Y + 66);
  for (let i = 0; i < 4; i += 1) {
    /** 排水篦子相对中线的横向偏移 */
    const grateOffset = (i % 2 === 0 ? -1 : 1) * (300 + Math.floor(i / 2) * 130);
    drawGrate(ctx, width / 2 + grateOffset, GROUND_SCREEN_Y + 86);
  }

  drawArenaMark(ctx, width / 2);

  for (const side of [-1, 1]) {
    /** 场地边界光圈中心 x */
    const edgeX = width / 2 + side * STAGE_HALF_WIDTH * VIEW_ZOOM;
    if (edgeX < -80 || edgeX > width + 80) {
      continue;
    }
    /** 边界光圈径向渐变 */
    const glow = ctx.createRadialGradient(
      edgeX,
      GROUND_SCREEN_Y + 6,
      0,
      edgeX,
      GROUND_SCREEN_Y + 6,
      74,
    );
    glow.addColorStop(0, 'rgba(96, 214, 255, 0.16)');
    glow.addColorStop(1, 'rgba(96, 214, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(edgeX - 74, GROUND_SCREEN_Y - 60, 148, 140);
    /** 边界光柱在地面的倒影 */
    const strip = ctx.createLinearGradient(0, GROUND_SCREEN_Y, 0, GROUND_SCREEN_Y + 82);
    strip.addColorStop(0, 'rgba(120, 226, 255, 0.22)');
    strip.addColorStop(1, 'rgba(120, 226, 255, 0)');
    ctx.fillStyle = strip;
    ctx.fillRect(edgeX - 4, GROUND_SCREEN_Y, 8, 82);
  }
  return canvas;
}

/**
 * 生成中央压暗层，提高角色剪影对比
 * @param designWidth 设计宽度
 */
function buildShade(designWidth: number): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(designWidth, DESIGN_HEIGHT);
  /** 中央压暗径向渐变 */
  const shade = ctx.createRadialGradient(
    designWidth / 2,
    470,
    90,
    designWidth / 2,
    470,
    470,
  );
  shade.addColorStop(0, 'rgba(3, 6, 12, 0.38)');
  shade.addColorStop(0.55, 'rgba(3, 6, 12, 0.18)');
  shade.addColorStop(1, 'rgba(3, 6, 12, 0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, designWidth, DESIGN_HEIGHT);
  return canvas;
}

/**
 * 生成暗角与底部压暗
 * @param designWidth 设计宽度
 */
function buildVignette(designWidth: number): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(designWidth, DESIGN_HEIGHT);
  /** 暗角径向渐变 */
  const vignette = ctx.createRadialGradient(
    designWidth / 2,
    330,
    240,
    designWidth / 2,
    330,
    Math.max(designWidth, DESIGN_HEIGHT) * 0.72,
  );
  vignette.addColorStop(0, 'rgba(2, 4, 9, 0)');
  vignette.addColorStop(0.62, 'rgba(2, 4, 9, 0.16)');
  vignette.addColorStop(1, 'rgba(2, 4, 9, 0.62)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, designWidth, DESIGN_HEIGHT);

  /** 底部压暗渐变 */
  const bottom = ctx.createLinearGradient(0, DESIGN_HEIGHT - 90, 0, DESIGN_HEIGHT);
  bottom.addColorStop(0, 'rgba(2, 4, 9, 0)');
  bottom.addColorStop(1, 'rgba(2, 4, 9, 0.35)');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, DESIGN_HEIGHT - 90, designWidth, 90);
  return canvas;
}

/**
 * 生成三层雨滴参数
 * @param rand 随机数生成器
 */
function buildRain(rand: () => number): RainLayerSpec[] {
  /** 三层雨的密度、透明度与视差 */
  const configs = [
    { parallax: 0.04, alpha: 0.10, width: 1, front: false, count: 70 },
    { parallax: 0.10, alpha: 0.16, width: 1.2, front: false, count: 84 },
    { parallax: 0.18, alpha: 0.26, width: 1.6, front: true, count: 44 },
  ];
  /** 雨层集合 */
  const layers: RainLayerSpec[] = [];
  for (let i = 0; i < configs.length; i += 1) {
    /** 当前层的雨滴 */
    const drops: RainDropSpec[] = [];
    for (let n = 0; n < configs[i].count; n += 1) {
      drops.push({
        xSeed: rand(),
        ySeed: rand(),
        vx: 110 + rand() * 140,
        vy: 950 + rand() * 650,
        length: 10 + rand() * 20,
      });
    }
    layers.push({
      parallax: configs[i].parallax,
      alpha: configs[i].alpha,
      width: configs[i].width,
      front: configs[i].front,
      drops,
    });
  }
  return layers;
}

/**
 * 生成地面涟漪参数
 * @param rand 随机数生成器
 */
function buildSplashes(rand: () => number): SplashSpec[] {
  /** 涟漪集合 */
  const splashes: SplashSpec[] = [];
  for (let i = 0; i < 32; i += 1) {
    splashes.push({
      xNorm: 0.02 + rand() * 0.96,
      y: GROUND_SCREEN_Y + 12 + rand() * 76,
      radius: 5 + rand() * 6,
      period: 28 + rand() * 36,
      phase: rand(),
    });
  }
  return splashes;
}

/**
 * 生成一次闪电的折线
 * @param frame 周期内起始帧
 * @param rand 随机数生成器
 * @param designWidth 设计宽度
 * @param strengthScale 强度缩放
 */
function createStrike(
  frame: number,
  rand: () => number,
  designWidth: number,
  strengthScale: number,
): StrikeSpec {
  /** 折线点集 */
  const bolt: BoltPoint[] = [];
  /** 落点末端 y */
  const endY = 540 + rand() * 40;
  /** 起始横向偏移 */
  let x = (rand() - 0.5) * designWidth * 0.7;
  /** 起始 y */
  let y = 24 + rand() * 30;
  bolt.push({ offsetX: x, y });
  /** 折线段数 */
  const segments = 9;
  /** 每段纵向步长 */
  const stepY = (endY - y) / segments;
  for (let i = 0; i < segments; i += 1) {
    x += (rand() - 0.5) * 60;
    y += stepY;
    bolt.push({ offsetX: x, y });
  }
  return {
    frame,
    strength: (0.55 + rand() * 0.45) * strengthScale,
    bolt,
  };
}

/**
 * 生成带多次闪电的雷暴周期
 * @param designWidth 设计宽度
 * @param rand 随机数生成器
 */
function buildStorm(designWidth: number, rand: () => number): StormSpec {
  /** 闪电记录 */
  const strikes: StrikeSpec[] = [];
  /** 下一次闪电的帧号 */
  let frame = 90 + Math.floor(rand() * 140);
  while (frame < 2400) {
    strikes.push(createStrike(frame, rand, designWidth, 1));
    if (rand() < 0.3) {
      strikes.push(createStrike(frame + 7, rand, designWidth, 0.55));
    }
    frame += 200 + Math.floor(rand() * 320);
  }
  return { cycle: frame, strikes };
}

/**
 * 生成地面蒸汽口参数
 * @param designWidth 设计宽度
 * @param rand 随机数生成器
 */
function buildSteam(designWidth: number, rand: () => number): SteamSpec[] {
  /** 蒸汽口相对中线的位置 */
  const fractions = [-0.22, 0.33];
  /** 蒸汽口集合 */
  const steam: SteamSpec[] = [];
  for (let i = 0; i < fractions.length; i += 1) {
    steam.push({
      offsetX: fractions[i] * designWidth,
      y: GROUND_SCREEN_Y - 2,
      phase: rand(),
      period: 110 + rand() * 60,
      strength: i === 0 ? 0.7 : 0.55,
    });
  }
  return steam;
}

/**
 * 生成可复用的蒸汽团贴图
 */
function buildSteamPuff(): HTMLCanvasElement {
  /** 贴图尺寸 */
  const size = 96;
  const { canvas, ctx } = createCanvas(size, size);
  /** 蒸汽团径向渐变 */
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, 46);
  grad.addColorStop(0, 'rgba(190, 215, 238, 0.8)');
  grad.addColorStop(0.55, 'rgba(170, 198, 226, 0.35)');
  grad.addColorStop(1, 'rgba(150, 180, 214, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

/**
 * 生成整套程序化舞台资源，同一设计宽度与种子产出完全一致
 * @param designWidth 设计宽度
 * @param maxShift 镜头跟随带来的最大横向位移，设计像素
 * @param seed 随机种子
 */
export function createStageArt(
  designWidth: number,
  maxShift: number,
  seed: number,
): StageArt {
  /** 伪随机数生成器 */
  const rand = createRandom(seed);
  /** 按视差系数扩展分层宽度，保证镜头移动时不露边 */
  const layerWidth = (factor: number): number => Math.ceil(designWidth + maxShift * factor * 2);
  /** 霓虹灯牌收集器 */
  const signs: NeonSign[] = [];
  /** 地面倒影光源收集器 */
  const glows: GlowSpec[] = [];
  /** 楼顶警示灯收集器 */
  const blinkers: BlinkerSpec[] = [];

  /** 天空画布与月亮位置 */
  const skyArt = buildSky(designWidth, rand);
  /** 月亮相对设计中线的横向偏移 */
  const moonOffsetX = skyArt.moonX - designWidth / 2;
  /** 云层画布 */
  const clouds = buildClouds(Math.ceil(designWidth * 0.9), rand);
  /** 远景画布 */
  const far = buildFar(layerWidth(STAGE_PARALLAX.far), rand, blinkers);
  /** 中景画布 */
  const mid = buildMid(designWidth, layerWidth(STAGE_PARALLAX.mid), rand, signs, glows, blinkers);
  /** 街面画布 */
  const street = buildStreet(designWidth, layerWidth(STAGE_PARALLAX.street), rand, glows);
  /** 中央压暗画布 */
  const shade = buildShade(designWidth);
  /** 地面画布 */
  const ground = buildGround(layerWidth(STAGE_PARALLAX.ground), rand);
  /** 暗角画布 */
  const vignette = buildVignette(designWidth);
  /** 雨层参数 */
  const rain = buildRain(rand);
  /** 涟漪参数 */
  const splashes = buildSplashes(rand);
  /** 蒸汽口参数 */
  const steam = buildSteam(designWidth, rand);
  /** 蒸汽团贴图 */
  const steamPuff = buildSteamPuff();
  /** 雷暴参数 */
  const storm = buildStorm(designWidth, rand);

  return {
    designWidth,
    sky: skyArt.canvas,
    moonOffsetX,
    clouds,
    far,
    mid,
    street,
    shade,
    ground,
    vignette,
    signs,
    glows,
    blinkers,
    rain,
    splashes,
    steam,
    steamPuff,
    storm,
  };
}