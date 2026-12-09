import { STEP_MS } from './constants';

/** 固定步长累加器，把真实时间切成稳定的逻辑步 */
export class FrameClock {
  /** 尚未消费的时间累加量（毫秒） */
  private accumulator: number = 0;

  /** 上一帧的时间戳，null 表示尚未初始化 */
  private lastMs: number | null = null;

  /**
   * 推进帧钟，按固定步长回调
   * @param nowMs 当前时间戳（毫秒）
   * @param onStep 每个逻辑步执行的回调
   * @returns 本次推进执行的逻辑步数
   */
  advance(nowMs: number, onStep: () => void): number {
    if (this.lastMs === null) {
      this.lastMs = nowMs;
      return 0;
    }

    this.accumulator += Math.min(nowMs - this.lastMs, 100);
    this.lastMs = nowMs;

    let steps = 0;
    while (this.accumulator >= STEP_MS) {
      onStep();
      this.accumulator -= STEP_MS;
      steps += 1;
    }
    return steps;
  }

  /**
   * 清空累加状态，暂停恢复时避免追帧
   */
  reset(): void {
    this.accumulator = 0;
    this.lastMs = null;
  }
}
