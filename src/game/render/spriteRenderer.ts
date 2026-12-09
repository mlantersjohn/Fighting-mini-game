import {
  DESIGN_HEIGHT,
  GROUND_SCREEN_Y,
} from '../core/constants';
import { clamp } from '../core/math';
import { activeHits } from '../core/actionRunner';
import type { Game } from '../core/game';
import type { Actor } from '../core/types';
import type { Camera } from './camera';
import { NormalShaderRenderer, type NormalSpriteDraw } from './normalShaderRenderer';
import type { AtlasFrame, SpriteAtlas } from './spriteAtlas';
import { StageRenderer } from './stageRenderer';

/** 精灵帧绘制信息，供受击闪白叠加复用 */
interface SpriteFrameInfo {
  /** 图集 id */
  atlasId: string;
  /** 当前帧矩形 */
  frame: AtlasFrame;
  /** 帧轴心 x */
  pivotX: number;
  /** 帧轴心 y */
  pivotY: number;
}

/** 受击闪白叠加项 */
interface FlashOverlay {
  /** 图集 id */
  atlasId: string;
  /** 当前帧矩形 */
  frame: AtlasFrame;
  /** 屏幕脚底 x */
  sx: number;
  /** 屏幕脚底 y，已含动作纵向偏移 */
  sy: number;
  /** 朝向 */
  facing: 1 | -1;
  /** 相机倍率 */
  zoom: number;
  /** 帧轴心 x */
  pivotX: number;
  /** 帧轴心 y */
  pivotY: number;
  /** 闪白强度 0~1 */
  strength: number;
}

/** 受击位移抖动的最大幅度，设计像素 */
const HIT_SHAKE_PIXELS = 3;

/**
 * 按飞行进度把垂直速度映射到空中帧下标，顶点落在收腿帧、落地落在伸腿帧
 * @param velY 当前垂直速度，正值上升、负值下落
 * @param launchVelocity 起跳初速度，px/s
 * @param count 空中帧数量
 */
function jumpAirFrameIndex(velY: number, launchVelocity: number, count: number): number {
  /** 飞行进度，上升段取平方根加快起跳动画、临近顶点放慢收腿，下落段线性伸腿 */
  const progress = velY > 0
    ? 0.5 * Math.sqrt(clamp(1 - velY / launchVelocity, 0, 1))
    : clamp(0.5 * (1 - velY / launchVelocity), 0.5, 1);
  return Math.min(count - 1, Math.floor(progress * count));
}

/** 逻辑帧计算出的精灵帧下标，-1 表示走占位渲染 */
export function spriteFrameIndex(actor: Actor): number {
  const instance = actor.action;
  if (!instance) {
    return -1;
  }

  const anim = instance.def.anim;
  if (!anim || anim.frames.length === 0) {
    return -1;
  }

  const count = anim.frames.length;
  if (instance.def.jumpVelocity !== undefined) {
    /** 地面预备帧占用首帧，空中段从其后开始 */
    const prepOffset = instance.def.prejumpFrames ? 1 : 0;
    if (prepOffset > 0 && actor.grounded) {
      return 0;
    }
    return prepOffset + jumpAirFrameIndex(
      actor.vel.y,
      instance.def.jumpVelocity,
      count - prepOffset,
    );
  }

  const fps = anim.fps ?? 60;
  const index = Math.floor((instance.frame * fps) / 60);

  if (instance.def.loop) {
    return index % count;
  }

  return Math.min(index, count - 1);
}

/** 按逻辑帧查找并绘制精灵，缺图时使用占位剪影 */
export class SpriteRenderer {
  /** 目标画布 */
  private readonly canvas: HTMLCanvasElement;

  /** 画布上下文 */
  private readonly ctx: CanvasRenderingContext2D;

  /** 已加载图集 */
  private atlases: Map<string, SpriteAtlas> = new Map();

  /** 按亮度系数压暗后的图集缓存，键为 图集id:亮度 */
  private tintedImages: Map<string, HTMLCanvasElement> = new Map();

  /** 纯白剪影图集缓存，按图集 id 索引，用于受击闪白 */
  private whiteImages: Map<string, HTMLCanvasElement> = new Map();

  /** 法向着色渲染器，环境不支持时为 null */
  private normalRenderer: NormalShaderRenderer | null;

  /** 程序化舞台渲染器 */
  private readonly stage: StageRenderer = new StageRenderer();

  /**
   * 创建渲染器
   * @param canvas 目标画布
   */
  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('无法获取 2D 画布上下文');
    }
    this.canvas = canvas;
    this.ctx = ctx;

    const normalRenderer = new NormalShaderRenderer();
    this.normalRenderer = normalRenderer.available ? normalRenderer : null;
  }

  /**
   * 更新图集集合
   * @param atlases 图集映射
   */
  setAtlases(atlases: Map<string, SpriteAtlas>): void {
    this.atlases = atlases;
    this.tintedImages.clear();
    this.whiteImages.clear();
    this.normalRenderer?.clearTextures();
  }

  /**
   * 绘制整个场景
   * @param game 游戏实例
   * @param camera 相机
   * @param flash 各角色受击闪白强度 0~1，缺省不闪
   */
  draw(game: Game, camera: Camera, flash: readonly number[] = []): void {
    /** 当前画布对应的设计宽度，随窗口比例自适应 */
    const designWidth = camera.viewWidth;
    /** 设计像素到画布像素的统一缩放，以高度为基准 */
    const scale = this.canvas.height / DESIGN_HEIGHT;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, designWidth, DESIGN_HEIGHT);

    this.stage.drawBack(this.ctx, camera, game.frame);

    /** 需要走法向着色的精灵 */
    const shadedSprites: NormalSpriteDraw[] = [];
    /** 需要在最上层叠加的受击闪白 */
    const overlays: FlashOverlay[] = [];
    /** 受击抖动方向，按帧交替 */
    const shakeFlip = game.frame % 2 === 0 ? 1 : -1;
    for (const actor of game.actors) {
      const shaded = this.drawActor(actor, camera, flash[actor.id] ?? 0, shakeFlip, overlays);
      if (shaded) {
        shadedSprites.push(shaded);
      }
    }

    if (this.normalRenderer && shadedSprites.length > 0) {
      const drawn = this.normalRenderer.draw(
        shadedSprites,
        this.canvas.width,
        this.canvas.height,
        designWidth,
        this.stage.flashStrength(game.frame),
      );
      if (drawn) {
        this.ctx.save();
        this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
        this.ctx.imageSmoothingEnabled = false;
        this.ctx.drawImage(this.normalRenderer.canvas, 0, 0, designWidth, DESIGN_HEIGHT);
        this.ctx.restore();
      }
    }

    this.drawFlashOverlays(overlays);
    this.stage.drawFront(this.ctx, camera, game.frame);
  }

  /**
   * 绘制单个角色
   * @param actor 角色状态
   * @param camera 相机
   * @param flash 受击闪白强度 0~1
   * @param shakeFlip 受击抖动方向 1 或 -1
   * @param overlays 受击闪白叠加收集列表
   * @returns 需要法向着色的精灵数据，走占位渲染时为 null
   */
  private drawActor(
    actor: Actor,
    camera: Camera,
    flash: number,
    shakeFlip: number,
    overlays: FlashOverlay[],
  ): NormalSpriteDraw | null {
    /** 当前相机倍率，随双方距离变化 */
    const zoom = camera.zoom;
    /** 动作的精灵纵向偏移，用于对齐不同裁切基准的动画 */
    const offsetY = (actor.action?.def.animOffsetY ?? 0) * zoom;
    const sx = camera.screenX(actor.pos.x);
    const sy = camera.screenY(actor.pos.y) - offsetY;

    const shadowAlpha = actor.pos.y > 0 ? 0.12 : 0.3;
    this.ctx.save();
    this.ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
    this.ctx.beginPath();
    this.ctx.ellipse(
      sx,
      GROUND_SCREEN_Y + 4,
      30 * zoom,
      8 * zoom,
      0,
      0,
      Math.PI * 2,
    );
    this.ctx.fill();
    this.ctx.restore();

    /** 受击抖动的横向偏移，影子保持原地 */
    const shakeX = flash > 0.05 ? shakeFlip * flash * HIT_SHAKE_PIXELS * zoom : 0;
    const bodyX = sx + shakeX;

    const frameInfo = this.drawSprite(actor, bodyX, sy, zoom);
    if (!frameInfo) {
      this.drawPlaceholder(actor, bodyX, sy, zoom, flash);
    } else if (flash > 0.02) {
      overlays.push({
        atlasId: frameInfo.atlasId,
        frame: frameInfo.frame,
        sx: bodyX,
        sy,
        facing: actor.facing,
        zoom,
        pivotX: frameInfo.pivotX,
        pivotY: frameInfo.pivotY,
        strength: flash,
      });
    }

    return this.createShadedSprite(actor, bodyX, sy, zoom);
  }

  /**
   * 构造法向着色所需的精灵数据
   * @param actor 角色状态
   * @param sx 屏幕脚底 x
   * @param sy 屏幕脚底 y
   * @param zoom 当前相机倍率
   */
  private createShadedSprite(actor: Actor, sx: number, sy: number, zoom: number): NormalSpriteDraw | null {
    const instance = actor.action;
    const atlas = actor.spriteAtlasId ? this.atlases.get(actor.spriteAtlasId) : undefined;
    if (!instance || !instance.def.anim || !atlas || !atlas.ready || !atlas.normalImage) {
      return null;
    }

    const albedo = atlas.image;
    if (!albedo) {
      return null;
    }

    const index = spriteFrameIndex(actor);
    if (index < 0) {
      return null;
    }
    const frame = atlas.frame(instance.def.anim.frames[index]);
    if (!frame) {
      return null;
    }

    const pivotX = frame.pivotX ?? frame.w / 2;
    const pivotY = frame.pivotY ?? frame.h;
    const sourceWidth = albedo.naturalWidth;
    const sourceHeight = albedo.naturalHeight;
    if (sourceWidth <= 0 || sourceHeight <= 0) {
      return null;
    }

    /** 放大后的精灵尺寸 */
    const drawWidth = frame.w * zoom;
    /** 放大后的脚底到顶边距离 */
    const drawHeight = frame.h * zoom;

    return {
      atlas,
      tint: actor.spriteTint,
      u0: frame.x / sourceWidth,
      v0: frame.y / sourceHeight,
      uSize: frame.w / sourceWidth,
      vSize: frame.h / sourceHeight,
      x: actor.facing === 1 ? sx - pivotX * zoom : sx - (drawWidth - pivotX * zoom),
      y: sy - pivotY * zoom,
      width: drawWidth,
      height: drawHeight,
      facing: actor.facing,
    };
  }

  /**
   * 按当前逻辑帧绘制精灵图
   * @param actor 角色状态
   * @param sx 屏幕脚底 x
   * @param sy 屏幕脚底 y
   * @param zoom 当前相机倍率
   * @returns 成功绘制时返回帧信息，用于受击闪白叠加
   */
  private drawSprite(
    actor: Actor,
    sx: number,
    sy: number,
    zoom: number,
  ): SpriteFrameInfo | null {
    const instance = actor.action;
    if (!instance || !instance.def.anim || !actor.spriteAtlasId) {
      return null;
    }

    const atlas = this.atlases.get(actor.spriteAtlasId);
    if (!atlas || !atlas.ready) {
      return null;
    }

    const image = this.albedoFor(atlas, actor.spriteTint);
    if (!image) {
      return null;
    }

    const index = spriteFrameIndex(actor);
    if (index < 0) {
      return null;
    }

    const frame = atlas.frame(instance.def.anim.frames[index]);
    if (!frame) {
      return null;
    }

    const pivotX = frame.pivotX ?? frame.w / 2;
    const pivotY = frame.pivotY ?? frame.h;

    const ctx = this.ctx;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(actor.facing * zoom, zoom);
    ctx.drawImage(
      image,
      frame.x,
      frame.y,
      frame.w,
      frame.h,
      -pivotX,
      -pivotY,
      frame.w,
      frame.h,
    );
    ctx.restore();

    return { atlasId: atlas.id, frame, pivotX, pivotY };
  }

  /**
   * 取得角色使用的图集图像，亮度小于 1 时返回按系数压暗的缓存副本
   * @param atlas 精灵图集
   * @param tint 亮度系数，1 为原色
   */
  private albedoFor(atlas: SpriteAtlas, tint: number): CanvasImageSource | null {
    const source = atlas.image;
    if (!source) {
      return null;
    }
    if (tint >= 1) {
      return source;
    }

    /** 调色缓存键，按图集与亮度区分 */
    const key = `${atlas.id}:${tint}`;
    const cached = this.tintedImages.get(key);
    if (cached) {
      return cached;
    }

    /** 压暗后的图集副本 */
    const canvas = document.createElement('canvas');
    canvas.width = source.naturalWidth;
    canvas.height = source.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return source;
    }
    ctx.drawImage(source, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = `rgba(0, 0, 0, ${1 - tint})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    this.tintedImages.set(key, canvas);
    return canvas;
  }

  /**
   * 取得图集的纯白剪影副本，用于受击闪白叠加
   * @param atlas 精灵图集
   */
  private whiteImageFor(atlas: SpriteAtlas): CanvasImageSource | null {
    const source = atlas.image;
    if (!source) {
      return null;
    }

    const cached = this.whiteImages.get(atlas.id);
    if (cached) {
      return cached;
    }

    /** 纯白剪影画布 */
    const canvas = document.createElement('canvas');
    canvas.width = source.naturalWidth;
    canvas.height = source.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return source;
    }
    ctx.drawImage(source, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    this.whiteImages.set(atlas.id, canvas);
    return canvas;
  }

  /**
   * 在角色之上叠加受击闪白，位于法向着色层之后保证不被覆盖
   * @param overlays 闪白叠加列表
   */
  private drawFlashOverlays(overlays: FlashOverlay[]): void {
    if (overlays.length === 0) {
      return;
    }

    const ctx = this.ctx;
    for (const overlay of overlays) {
      const atlas = this.atlases.get(overlay.atlasId);
      if (!atlas) {
        continue;
      }
      const image = this.whiteImageFor(atlas);
      if (!image) {
        continue;
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, overlay.strength);
      ctx.translate(overlay.sx, overlay.sy);
      ctx.scale(overlay.facing * overlay.zoom, overlay.zoom);
      ctx.drawImage(
        image,
        overlay.frame.x,
        overlay.frame.y,
        overlay.frame.w,
        overlay.frame.h,
        -overlay.pivotX,
        -overlay.pivotY,
        overlay.frame.w,
        overlay.frame.h,
      );
      ctx.restore();
    }
  }

  /**
   * 占位剪影渲染，保证无美术资源时逻辑仍可调试
   * @param actor 角色状态
   * @param sx 屏幕脚底 x
   * @param sy 屏幕脚底 y
   * @param zoom 当前相机倍率
   * @param flash 受击闪白强度 0~1
   */
  private drawPlaceholder(
    actor: Actor,
    sx: number,
    sy: number,
    zoom: number,
    flash: number,
  ): void {
    const ctx = this.ctx;
    const instance = actor.action;
    const isKo = instance ? instance.def.id === 'ko' : false;
    const isStunned = instance
      ? instance.def.tags.includes('hitstun') || instance.def.tags.includes('blockstun')
      : false;
    const flashing = flash > 0.35 || (isStunned && actor.hitstop > 0);

    const baseColor = isKo ? '#6f7682' : actor.id === 0 ? '#4fc3f7' : '#ff8a65';
    const bodyColor = flashing ? '#ffffff' : baseColor;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(actor.facing * zoom, zoom);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(-20, -58, 15, 58);
    ctx.fillRect(5, -58, 15, 58);

    ctx.fillStyle = bodyColor;
    ctx.globalAlpha = 0.7;
    ctx.fillRect(-20, -58, 15, 58);
    ctx.fillRect(5, -58, 15, 58);
    ctx.globalAlpha = 1;
    ctx.fillRect(-22, -140, 44, 85);

    ctx.beginPath();
    ctx.arc(0, -152, 18, 0, Math.PI * 2);
    ctx.fill();

    if (instance) {
      const hits = activeHits(instance.def, instance.frame);
      if (hits.length > 0) {
        const box = hits[0].box;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(box.x, -box.y - box.h, box.w, box.h);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = bodyColor;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(8, -118);
        ctx.lineTo(box.x + box.w * 0.7, -box.y - box.h * 0.5);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /** 释放缓存资源 */
  dispose(): void {
    this.stage.dispose();
    this.atlases = new Map();
    this.tintedImages.clear();
    this.whiteImages.clear();
    this.normalRenderer?.dispose();
    this.normalRenderer = null;
  }
}
