import type { ActionDef } from '../core/types';

/** 图集中的单帧矩形与轴心 */
export interface AtlasFrame {
  /** 帧左上角在图片中的 x */
  x: number;
  /** 帧左上角在图片中的 y */
  y: number;
  /** 帧宽度 */
  w: number;
  /** 帧高度 */
  h: number;
  /** 帧左上角到脚底中心的横向偏移，缺省为 w/2 */
  pivotX?: number;
  /** 帧左上角到脚底中心的纵向偏移，缺省为 h */
  pivotY?: number;
}

/** 图集元数据 */
export interface AtlasMeta {
  /** 图片文件名 */
  image: string;
  /** 法向图文件名，缺省表示没有法向数据 */
  normalImage?: string;
  /** 单元格宽度，导出参考值 */
  frameWidth?: number;
  /** 单元格高度，导出参考值 */
  frameHeight?: number;
  /** 帧名到帧矩形的映射 */
  frames: Record<string, AtlasFrame>;
}

/** 图集加载配置 */
export interface AtlasConfig {
  /** 图集 id */
  id: string;
  /** 元数据 JSON 地址 */
  url: string;
}

/** 单张角色图集 */
export class SpriteAtlas {
  /** 图集 id */
  readonly id: string;

  /** 图集元数据 */
  readonly meta: AtlasMeta;

  /** 解码后的图片，未加载时为 null */
  image: HTMLImageElement | null = null;

  /** 解码后的法向图，无数据或加载失败时为 null */
  normalImage: HTMLImageElement | null = null;

  /**
   * 创建图集对象
   * @param id 图集 id
   * @param meta 图集元数据
   */
  constructor(id: string, meta: AtlasMeta) {
    this.id = id;
    this.meta = meta;
  }

  /** 图片是否已经可以绘制 */
  get ready(): boolean {
    return this.image !== null && this.image.complete && this.image.naturalWidth > 0;
  }

  /**
   * 按帧名查询帧矩形
   * @param name 帧名
   */
  frame(name: string): AtlasFrame | null {
    return this.meta.frames[name] ?? null;
  }
}

/**
 * 加载单张图片
 * @param url 图片地址
 */
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`图片加载失败: ${url}`));
    image.src = url;
  });
}

/**
 * 加载一张图集，失败时返回 null 并走占位渲染
 * @param id 图集 id
 * @param url 元数据 JSON 地址
 */
export async function loadAtlas(id: string, url: string): Promise<SpriteAtlas | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      return null;
    }
    const meta = await response.json() as AtlasMeta;
    const atlas = new SpriteAtlas(id, meta);
    const baseUrl = new URL(url, window.location.href);
    const imageUrl = new URL(meta.image, baseUrl).href;
    atlas.image = await loadImage(imageUrl);
    if (meta.normalImage) {
      const normalUrl = new URL(meta.normalImage, baseUrl).href;
      atlas.normalImage = await loadImage(normalUrl).catch(() => null);
    }
    return atlas;
  } catch {
    return null;
  }
}

/**
 * 批量加载图集
 * @param configs 图集加载配置列表
 */
export async function loadAtlases(
  configs: readonly AtlasConfig[],
): Promise<Map<string, SpriteAtlas>> {
  const result = new Map<string, SpriteAtlas>();
  for (const config of configs) {
    const atlas = await loadAtlas(config.id, config.url);
    if (atlas) {
      result.set(config.id, atlas);
    }
  }
  return result;
}

/**
 * 收集动作数据中缺失的精灵帧
 * @param actions 全部动作定义
 * @param atlases 已加载图集
 * @param atlasId 角色绑定图集，null 表示没有绑定
 */
export function collectMissingFrames(
  actions: readonly ActionDef[],
  atlases: ReadonlyMap<string, SpriteAtlas>,
  atlasId: string | null,
): string[] {
  const missing: string[] = [];
  const atlas = atlasId ? atlases.get(atlasId) ?? null : null;

  for (const action of actions) {
    if (!action.anim) {
      continue;
    }
    for (const frameName of action.anim.frames) {
      const frame = atlas ? atlas.frame(frameName) : null;
      if (!frame) {
        missing.push(frameName);
      }
    }
  }

  return missing;
}
