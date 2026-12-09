import { DESIGN_HEIGHT, STEP_SECONDS } from '../core/constants';
import type { Game } from '../core/game';
import type { HitEvent } from '../core/types';
import type { Camera } from './camera';
import { hitBlockPreset, hitHeavyPreset, hitLightPreset } from './effectPresets';
import { ParticleSystem } from './particleSystem';

/** 判定为重攻击的伤害阈值，达到即使用重击特效 */
const HEAVY_DAMAGE_THRESHOLD = 10;

/** 单次绘制最多补算的逻辑步数，掉帧时避免粒子瞬间突进 */
const MAX_CATCHUP_STEPS = 4;

/** 命中事件允许的最大延迟帧数，切后台恢复时丢弃过期特效 */
const MAX_EVENT_AGE_FRAMES = 4;

/** 命中特效渲染器：把命中事件转成 Niagara 风格粒子发射 */
export class EffectRenderer {
  /** 目标画布 */
  private readonly canvas: HTMLCanvasElement;

  /** 画布上下文 */
  private readonly ctx: CanvasRenderingContext2D;

  /** 粒子系统实例 */
  private readonly particles: ParticleSystem = new ParticleSystem();

  /** 上一帧绘制的全局帧号，负数表示尚未绘制 */
  private lastFrame = -1;

  /**
   * 创建特效渲染器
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
   * 推进粒子并绘制，应位于精灵与法向着色之后、调试框之前
   * @param game 游戏实例
   * @param camera 相机
   * @param events 本帧待消费的命中事件
   */
  draw(game: Game, camera: Camera, events: readonly HitEvent[]): void {
    if (game.frame < this.lastFrame) {
      this.particles.clear();
      this.lastFrame = -1;
    }

    /** 本次绘制需要补算的逻辑步数 */
    const steps = this.lastFrame < 0
      ? 0
      : Math.min(MAX_CATCHUP_STEPS, Math.max(0, game.frame - this.lastFrame));
    this.lastFrame = game.frame;

    for (let i = 0; i < steps; i += 1) {
      this.particles.update(STEP_SECONDS);
    }

    for (const event of events) {
      if (game.frame - event.frame > MAX_EVENT_AGE_FRAMES) {
        continue;
      }
      this.emitHit(event);
    }

    /** 设计像素到画布像素的统一缩放，以高度为基准 */
    const scale = this.canvas.height / DESIGN_HEIGHT;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.particles.draw(this.ctx, camera);
  }

  /** 释放粒子状态 */
  dispose(): void {
    this.particles.clear();
    this.lastFrame = -1;
  }

  /**
   * 按命中事件发射对应预设的火花
   * @param event 命中事件
   */
  private emitHit(event: HitEvent): void {
    /** 按接触结果与伤害挑选预设 */
    const preset = event.zone === 'block'
      ? hitBlockPreset
      : event.damage >= HEAVY_DAMAGE_THRESHOLD
        ? hitHeavyPreset
        : hitLightPreset;
    /** 事件派生的随机种子，同一命中每次重绘外观一致 */
    const seed = event.frame * 2654435761 + event.defender * 977 + event.attacker * 131;
    this.particles.emitPreset(preset, {
      origin: event.point,
      seed,
      facing: event.facing,
    });
  }
}