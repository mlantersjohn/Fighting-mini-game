import type { HitEvent } from '../core/types';

/** 轻击闪白持续帧数 */
const HIT_FLASH_FRAMES = 3;

/** 重击闪白持续帧数 */
const HEAVY_FLASH_FRAMES = 4;

/** 格挡闪白持续帧数 */
const BLOCK_FLASH_FRAMES = 2;

/** 轻击闪白峰值 */
const HIT_FLASH_POWER = 0.8;

/** 重击闪白峰值 */
const HEAVY_FLASH_POWER = 0.95;

/** 格挡闪白峰值 */
const BLOCK_FLASH_POWER = 0.5;

/** 重击判定阈值，与特效预设保持一致 */
const HEAVY_DAMAGE_THRESHOLD = 10;

/** 受击闪白状态：纯表现层，按逻辑帧自然衰减，不进入内核 */
export class HitFlashState {
  /** 各角色闪白结束帧 */
  private until: [number, number] = [0, 0];

  /** 各角色闪白窗口长度，帧 */
  private span: [number, number] = [1, 1];

  /** 各角色闪白峰值 */
  private peak: [number, number] = [0, 0];

  /**
   * 消费命中事件，刷新受击方的闪白时间窗
   * @param events 本帧命中事件
   */
  update(events: readonly HitEvent[]): void {
    for (const event of events) {
      const blocked = event.zone === 'block';
      /** 本次闪白持续帧数 */
      const duration = blocked
        ? BLOCK_FLASH_FRAMES
        : event.damage >= HEAVY_DAMAGE_THRESHOLD
          ? HEAVY_FLASH_FRAMES
          : HIT_FLASH_FRAMES;
      /** 本次闪白峰值强度 */
      const power = blocked
        ? BLOCK_FLASH_POWER
        : event.damage >= HEAVY_DAMAGE_THRESHOLD
          ? HEAVY_FLASH_POWER
          : HIT_FLASH_POWER;
      /** 本次闪白结束帧 */
      const end = event.frame + duration;
      if (end > this.until[event.defender]) {
        this.until[event.defender] = end;
        this.span[event.defender] = duration;
        this.peak[event.defender] = power;
      }
    }
  }

  /**
   * 读取当前帧各角色的闪白强度
   * @param frame 当前全局帧号
   */
  strengths(frame: number): number[] {
    return [this.strengthOf(0, frame), this.strengthOf(1, frame)];
  }

  /** 清空所有闪白状态 */
  clear(): void {
    this.until = [0, 0];
    this.span = [1, 1];
    this.peak = [0, 0];
  }

  /**
   * 计算单个角色当前闪白强度
   * @param id 角色索引
   * @param frame 当前全局帧号
   */
  private strengthOf(id: 0 | 1, frame: number): number {
    /** 剩余闪白帧数 */
    const remaining = this.until[id] - frame;
    if (remaining <= 0) {
      return 0;
    }
    return this.peak[id] * (remaining / this.span[id]);
  }
}