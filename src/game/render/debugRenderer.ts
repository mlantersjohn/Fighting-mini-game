import {
  DESIGN_HEIGHT,
  DEFAULT_HURTBOX,
  STAGE_HALF_WIDTH,
} from '../core/constants';
import { activeHits, segmentAt } from '../core/actionRunner';
import { toWorld } from '../core/math';
import type { Game } from '../core/game';
import type { Actor, Box2, Segment } from '../core/types';
import type { Camera } from './camera';
import { drawLabel, fillAndStrokeRect, strokeRect } from './drawUtils';

/** 默认受击框列表 */
const defaultHurtboxes: readonly Box2[] = [DEFAULT_HURTBOX];

/** 世界坐标转换临时框 */
const scratchBox: Box2 = { x: 0, y: 0, w: 0, h: 0 };

/**
 * 把本地框转换为屏幕矩形
 * @param camera 相机
 * @param actor 所属角色
 * @param box 本地框
 */
function toScreenRect(camera: Camera, actor: Actor, box: Box2): Box2 {
  const world = toWorld(box, actor, scratchBox);
  return {
    x: camera.screenX(world.x),
    y: camera.screenY(world.y + world.h),
    w: world.w * camera.zoom,
    h: world.h * camera.zoom,
  };
}

/**
 * 根据帧段内容选择帧条颜色
 * @param segment 帧段
 */
function segmentColor(segment: Segment): string {
  if (segment.hits && segment.hits.length > 0) {
    return '#ff6b6b';
  }
  if (segment.invuln) {
    return '#ffd166';
  }
  if (segment.cancel.tags.length > 0) {
    return '#4ade80';
  }
  return '#5b6577';
}

/** 调试叠加层：判定框、帧条、坐标与帧号 */
export class DebugRenderer {
  /** 目标画布 */
  private readonly canvas: HTMLCanvasElement;

  /** 画布上下文 */
  private readonly ctx: CanvasRenderingContext2D;

  /**
   * 创建调试渲染器
   * @param canvas 目标画布
   */
  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('无法获取 2D 画布上下文');
    }
    this.canvas = canvas;
    this.ctx = ctx;
  }

  /**
   * 绘制调试信息
   * @param game 游戏实例
   * @param camera 相机
   */
  draw(game: Game, camera: Camera): void {
    /** 当前画布对应的设计宽度，随窗口比例自适应 */
    const designWidth = camera.viewWidth;
    /** 设计像素到画布像素的统一缩放，以高度为基准 */
    const scale = this.canvas.height / DESIGN_HEIGHT;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);

    this.drawGrid(camera);

    for (const actor of game.actors) {
      this.drawActorBoxes(actor, camera, game.debug.showHurtboxes, game.debug.showHitboxes);
      this.drawAxis(actor, camera);
      this.drawActorLabel(actor, camera);
    }

    for (const actor of game.actors) {
      this.drawFrameBar(actor, designWidth);
    }

    drawLabel(this.ctx, `F ${game.frame}`, designWidth - 90, 24, '#9fb3c8', 'bold 16px monospace');
    if (game.debug.missingSprites.length > 0) {
      drawLabel(
        this.ctx,
        `缺失帧 ${game.debug.missingSprites.length}`,
        designWidth - 140,
        DESIGN_HEIGHT - 50,
        '#ff9f43',
      );
    }
  }

  /**
   * 绘制地面坐标刻度
   * @param camera 相机
   */
  private drawGrid(camera: Camera): void {
    const ctx = this.ctx;
    ctx.save();
    for (let worldX = -STAGE_HALF_WIDTH; worldX <= STAGE_HALF_WIDTH; worldX += 100) {
      const x = camera.screenX(worldX);
      if (x < -10 || x > camera.viewWidth + 10) {
        continue;
      }
      ctx.fillStyle = worldX === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.07)';
      ctx.fillRect(x, 560, 1, 20);
      if (worldX % 200 === 0) {
        drawLabel(ctx, String(worldX), x + 3, 556, 'rgba(200,215,230,0.4)', '10px monospace');
      }
    }
    ctx.restore();
  }

  /**
   * 绘制角色的攻击框与受击框
   * @param actor 角色状态
   * @param camera 相机
   * @param showHurtboxes 是否绘制受击框
   * @param showHitboxes 是否绘制攻击框
   */
  private drawActorBoxes(
    actor: Actor,
    camera: Camera,
    showHurtboxes: boolean,
    showHitboxes: boolean,
  ): void {
    const instance = actor.action;
    if (!instance) {
      return;
    }

    if (showHurtboxes) {
      const segment = segmentAt(instance.def, instance.frame);
      const invulnerable = segment?.invuln === true;
      const boxes = instance.def.hurtboxes ?? defaultHurtboxes;
      for (const box of boxes) {
        const rect = toScreenRect(camera, actor, box);
        if (invulnerable) {
          strokeRect(this.ctx, rect.x, rect.y, rect.w, rect.h, '#ffd166', true);
        } else {
          fillAndStrokeRect(
            this.ctx,
            rect.x,
            rect.y,
            rect.w,
            rect.h,
            '#2ecc71',
            'rgba(46, 204, 113, 0.16)',
          );
        }
      }
    }

    if (showHitboxes) {
      for (const hit of activeHits(instance.def, instance.frame)) {
        const rect = toScreenRect(camera, actor, hit.box);
        fillAndStrokeRect(
          this.ctx,
          rect.x,
          rect.y,
          rect.w,
          rect.h,
          '#ff4757',
          'rgba(255, 71, 87, 0.18)',
        );
      }
    }
  }

  /**
   * 绘制脚底轴心十字
   * @param actor 角色状态
   * @param camera 相机
   */
  private drawAxis(actor: Actor, camera: Camera): void {
    const ctx = this.ctx;
    const x = camera.screenX(actor.pos.x);
    const y = camera.screenY(actor.pos.y);
    ctx.save();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 12, y);
    ctx.lineTo(x + 12, y);
    ctx.moveTo(x, y - 12);
    ctx.lineTo(x, y + 12);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * 绘制角色状态标签
   * @param actor 角色状态
   * @param camera 相机
   */
  private drawActorLabel(actor: Actor, camera: Camera): void {
    const instance = actor.action;
    const x = camera.screenX(actor.pos.x) - 46;
    /** 标签底边相对脚底的高度，跟随当前位置的相机倍率 */
    const y = camera.screenY(actor.pos.y) - (DEFAULT_HURTBOX.h * camera.zoom + 14);
    const zone = instance ? instance.lastHitZone : 'whiff';
    const text = instance
      ? `P${actor.id + 1} ${instance.def.id} f${instance.frame} ${zone}`
      : `P${actor.id + 1} idle`;
    drawLabel(this.ctx, text, x, y, actor.id === 0 ? '#7fd4ff' : '#ffab91');
  }

  /**
   * 绘制角色动作帧条
   * @param actor 角色状态
   * @param designWidth 当前画布对应的设计宽度
   */
  private drawFrameBar(actor: Actor, designWidth: number): void {
    const ctx = this.ctx;
    const instance = actor.action;
    if (!instance) {
      return;
    }

    /** 帧条宽度，窄窗口下按半屏宽度收缩 */
    const barWidth = Math.min(600, (designWidth - 60) / 2);
    const barHeight = 10;
    const barX = actor.id === 0 ? 20 : designWidth - 20 - barWidth;
    const barY = DESIGN_HEIGHT - 26;

    for (const segment of instance.def.segments) {
      const ratioStart = segment.from / instance.def.frames;
      const ratioWidth = (segment.to - segment.from) / instance.def.frames;
      ctx.save();
      ctx.fillStyle = segmentColor(segment);
      ctx.globalAlpha = 0.75;
      ctx.fillRect(barX + ratioStart * barWidth, barY, ratioWidth * barWidth, barHeight);
      ctx.restore();
    }

    strokeRect(ctx, barX, barY, barWidth, barHeight, 'rgba(255,255,255,0.25)');

    const playhead = barX + (instance.frame / instance.def.frames) * barWidth;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(playhead - 1, barY - 3, 2, barHeight + 6);
    ctx.restore();

    drawLabel(
      ctx,
      `${instance.def.id}  f${instance.frame}/${instance.def.frames}  hitstop ${actor.hitstop}  ${instance.lastHitZone}`,
      barX,
      barY - 6,
      actor.id === 0 ? '#7fd4ff' : '#ffab91',
    );
  }
}
