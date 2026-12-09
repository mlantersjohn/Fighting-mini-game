import type { Actor, PlayerId } from './types';

/** 抢二获胜，三局两胜 */
export const WINS_TO_TAKE_MATCH = 2;

/** KO 后最早切入结算所需的帧数，给倒地动作留出时间 */
const MIN_KO_SETTLE_FRAMES = 45;

/** KO 后最迟切入结算的帧数，防止异常状态一直卡在战斗阶段 */
const MAX_KO_SETTLE_FRAMES = 200;

/** 对局阶段：战斗、单局结算、整场结算 */
export type MatchPhase = 'fight' | 'roundOver' | 'matchOver';

/** 对局只读快照 */
export interface MatchSnapshot {
  /** 当前第几局，从 1 开始 */
  round: number;
  /** 双方已赢局数 */
  wins: readonly [number, number];
  /** 当前阶段 */
  phase: MatchPhase;
  /** 本局胜者，双倒为 null */
  roundWinner: PlayerId | null;
  /** 最终胜者，未决出为 null */
  matchWinner: PlayerId | null;
}

/** 三局两胜的对局控制器，只依赖角色血量与动作状态 */
export class Match {
  /** 当前局号，从 1 开始 */
  private round = 1;

  /** 双方已赢局数 */
  private wins: [number, number] = [0, 0];

  /** 当前阶段 */
  private currentPhase: MatchPhase = 'fight';

  /** 本局胜者 */
  private roundWinner: PlayerId | null = null;

  /** 最终胜者 */
  private matchWinner: PlayerId | null = null;

  /** KO 后的等待帧数，-1 表示尚未检出倒地 */
  private settleFrames = -1;

  /** 当前阶段 */
  get phase(): MatchPhase {
    return this.currentPhase;
  }

  /**
   * 战斗阶段推进一帧，检测 KO 并在倒地后结算本局
   * @param actors 双方角色
   * @returns 本帧是否结算了一局
   */
  step(actors: readonly [Actor, Actor]): boolean {
    if (this.currentPhase !== 'fight') {
      return false;
    }
    /** 双方是否已倒下 */
    const down: [boolean, boolean] = [actors[0].hp <= 0, actors[1].hp <= 0];
    if (!down[0] && !down[1]) {
      this.settleFrames = -1;
      return false;
    }
    if (this.settleFrames < 0) {
      this.settleFrames = 0;
    }
    this.settleFrames += 1;

    /** 所有倒地角色是否已经进入躺地动作 */
    const landed = down.every((isDown, index) => (
      !isDown || actors[index].action?.def.id === 'ko_down'
    ));
    if (this.settleFrames < MIN_KO_SETTLE_FRAMES) {
      return false;
    }
    if (!landed && this.settleFrames < MAX_KO_SETTLE_FRAMES) {
      return false;
    }

    this.settleFrames = -1;
    this.settleRound(down);
    return true;
  }

  /**
   * 进入下一局
   * @param replay 双倒时是否原局重赛
   */
  nextRound(replay: boolean): void {
    this.currentPhase = 'fight';
    this.roundWinner = null;
    this.settleFrames = -1;
    if (!replay) {
      this.round += 1;
    }
  }

  /** 重置整场对局 */
  reset(): void {
    this.round = 1;
    this.wins = [0, 0];
    this.currentPhase = 'fight';
    this.roundWinner = null;
    this.matchWinner = null;
    this.settleFrames = -1;
  }

  /** 返回只读快照 */
  snapshot(): MatchSnapshot {
    return {
      round: this.round,
      wins: [this.wins[0], this.wins[1]],
      phase: this.currentPhase,
      roundWinner: this.roundWinner,
      matchWinner: this.matchWinner,
    };
  }

  /**
   * 结算本局并累加局分
   * @param down 双方是否倒下
   */
  private settleRound(down: readonly [boolean, boolean]): void {
    /** 本局胜者，双倒为 null */
    const winner: PlayerId | null = down[0] && down[1] ? null : down[0] ? 1 : 0;
    this.roundWinner = winner;
    if (winner !== null) {
      this.wins[winner] += 1;
    }
    if (winner !== null && this.wins[winner] >= WINS_TO_TAKE_MATCH) {
      this.currentPhase = 'matchOver';
      this.matchWinner = winner;
      return;
    }
    this.currentPhase = 'roundOver';
  }
}