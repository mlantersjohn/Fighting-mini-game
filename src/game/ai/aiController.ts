import { isFreeAction } from '../core/actionRunner';
import { AIR_ATTACK_MIN_HEIGHT } from '../core/constants';
import type { Game } from '../core/game';
import type { Actor, RawInput } from '../core/types';

/** AI 地面行动计划 */
type GroundPlan = 'approach' | 'retreat' | 'guard' | 'wait' | 'jumpIn';

/** AI 可触发的攻击槽位 */
type AttackSlot = 'lightPunch' | 'lightKick' | 'heavyAttack' | 'heavyKick';

/** 两次决策的最短间隔，帧 */
const THINK_MIN = 6;

/** 两次决策的最长间隔，帧 */
const THINK_MAX = 14;

/** 察觉对手出新招后选择防守的概率 */
const GUARD_CHANCE = 0.45;

/** 防守反应延迟下限，帧 */
const GUARD_DELAY_MIN = 2;

/** 防守反应延迟上限，帧 */
const GUARD_DELAY_MAX = 5;

/** 单次举盾持续下限，帧 */
const GUARD_HOLD_MIN = 14;

/** 单次举盾持续上限，帧 */
const GUARD_HOLD_MAX = 28;

/** 触发防守反应的距离，世界像素 */
const THREAT_DISTANCE = 240;

/** 空中出招的距离上限，世界像素 */
const AIR_ATTACK_DISTANCE = 165;

/** 攻击后的冷却下限，帧 */
const ATTACK_COOLDOWN_MIN = 20;

/** 攻击后的冷却上限，帧 */
const ATTACK_COOLDOWN_MAX = 46;

/**
 * 创建确定性伪随机函数，相同种子产出相同序列
 * @param seed 初始种子
 */
function createRandom(seed: number): () => number {
  /** 伪随机内部状态 */
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    /** 当前轮的混淆中间值 */
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** 单人模式下的 P2 控制器：按距离、对手动作与确定性随机做决策，直接产出原始输入 */
export class AiController {
  /** 初始随机种子，重置时据此还原序列 */
  private readonly seed: number;

  /** 确定性伪随机函数 */
  private random: () => number;

  /** 距下次决策的帧数 */
  private thinkTimer = 0;

  /** 当前行动计划的剩余帧数 */
  private planTimer = 0;

  /** 当前行动计划 */
  private plan: GroundPlan = 'wait';

  /** 当前计划是否按住跑步键 */
  private runPlan = false;

  /** 本帧水平方向：-1 左、0 原地、1 右 */
  private moveX: -1 | 0 | 1 = 0;

  /** 本帧是否按住跑步键 */
  private runHeld = false;

  /** 跳跃按键保持帧数，用于制造按键沿 */
  private jumpTimer = 0;

  /** 本帧要按下的攻击槽位，消费后清空 */
  private attackSlot: AttackSlot | null = null;

  /** 举盾前的反应延迟剩余帧数 */
  private guardDelay = 0;

  /** 举盾剩余帧数 */
  private guardTimer = 0;

  /** 攻击冷却剩余帧数 */
  private attackCooldown = 0;

  /** 本次滞空是否已经出过空中攻击 */
  private airAttackUsed = false;

  /** 上一次观察到的对手动作键，用于识别新出招 */
  private lastFoeAction = '';

  /**
   * 创建 AI 控制器
   * @param seed 随机种子，默认固定值保证可复现
   */
  constructor(seed: number = 20261127) {
    this.seed = seed;
    this.random = createRandom(seed);
  }

  /** 重置内部计时与随机序列，对局重开时调用 */
  reset(): void {
    this.random = createRandom(this.seed);
    this.thinkTimer = 0;
    this.planTimer = 0;
    this.plan = 'wait';
    this.runPlan = false;
    this.moveX = 0;
    this.runHeld = false;
    this.jumpTimer = 0;
    this.attackSlot = null;
    this.guardDelay = 0;
    this.guardTimer = 0;
    this.attackCooldown = 0;
    this.airAttackUsed = false;
    this.lastFoeAction = '';
  }

  /**
   * 推进一帧 AI 决策并产出 P2 原始输入
   * @param game 当前游戏实例
   */
  update(game: Game): RawInput {
    /** AI 操控的角色，固定为 P2 */
    const self = game.actors[1];
    /** 玩家操控的角色 P1 */
    const foe = game.actors[0];
    this.tickTimers();
    if (self.grounded) {
      this.airAttackUsed = false;
    }

    /** 对手相对自己的水平偏移，正数表示对手在右 */
    const dx = foe.pos.x - self.pos.x;
    /** 双方水平距离 */
    const dist = Math.abs(dx);
    /** 指向对手的屏幕方向 */
    const toward: -1 | 1 = dx >= 0 ? 1 : -1;
    /** 背离对手的屏幕方向，用于后退与格挡 */
    const away: -1 | 1 = toward === 1 ? -1 : 1;

    this.observeAttack(self, foe, dist);

    if (!self.grounded) {
      this.moveX = toward;
      this.runHeld = false;
      this.tryAirAttack(self, dist);
      return this.buildInput();
    }

    if (this.guardTimer > 0) {
      this.moveX = away;
      this.runHeld = false;
      return this.buildInput();
    }

    if (self.action && !isFreeAction(self.action)) {
      /** 当前动作标签，用于区分硬直、起跳与其他锁身动作 */
      const tags = self.action.def.tags;
      if (tags.includes('hitstun') || tags.includes('blockstun')) {
        this.moveX = away;
      } else if (tags.includes('jump')) {
        this.moveX = toward;
      } else {
        this.moveX = 0;
      }
      this.runHeld = false;
      return this.buildInput();
    }

    if (this.planTimer > 0) {
      this.applyPlan(toward, away);
    } else {
      this.think(dist);
      this.applyPlan(toward, away);
    }
    return this.buildInput();
  }

  /** 递减内部计时器，反应延迟走完时开始举盾 */
  private tickTimers(): void {
    this.thinkTimer = Math.max(0, this.thinkTimer - 1);
    this.planTimer = Math.max(0, this.planTimer - 1);
    this.attackCooldown = Math.max(0, this.attackCooldown - 1);
    this.jumpTimer = Math.max(0, this.jumpTimer - 1);
    this.guardTimer = Math.max(0, this.guardTimer - 1);
    if (this.guardDelay > 0) {
      this.guardDelay -= 1;
      if (this.guardDelay === 0) {
        this.guardTimer = GUARD_HOLD_MIN + Math.floor(this.random() * (GUARD_HOLD_MAX - GUARD_HOLD_MIN + 1));
      }
    }
  }

  /**
   * 观察对手是否新起手攻击，按概率安排防守反应
   * @param self AI 角色
   * @param foe 对手角色
   * @param dist 双方水平距离
   */
  private observeAttack(self: Actor, foe: Actor, dist: number): void {
    /** 对手当前动作，null 表示空闲 */
    const instance = foe.action;
    /** 对手动作键，用于识别同一次出招 */
    const key = instance ? `${instance.def.id}:${instance.startedAt}` : '';
    if (key === this.lastFoeAction) {
      return;
    }
    this.lastFoeAction = key;
    if (!self.grounded || instance === null || dist > THREAT_DISTANCE) {
      return;
    }
    if (!instance.def.tags.includes('attack')) {
      return;
    }
    if (this.random() < GUARD_CHANCE) {
      this.guardDelay = GUARD_DELAY_MIN + Math.floor(this.random() * (GUARD_DELAY_MAX - GUARD_DELAY_MIN + 1));
    }
  }

  /**
   * 空中接近时按概率出一次空中攻击
   * @param self AI 角色
   * @param dist 双方水平距离
   */
  private tryAirAttack(self: Actor, dist: number): void {
    /** 当前动作，用于确认仍在跳跃段 */
    const action = self.action;
    /** 是否处于可接空中招的跳跃动作 */
    const jumping = action !== null && action.def.tags.includes('jump');
    if (this.airAttackUsed || !jumping || dist > AIR_ATTACK_DISTANCE) {
      return;
    }
    if (self.pos.y < AIR_ATTACK_MIN_HEIGHT) {
      return;
    }
    this.airAttackUsed = true;
    this.attackSlot = this.random() < 0.3 ? 'heavyKick' : 'lightKick';
  }

  /**
   * 重新选择地面行动计划，必要时立即发出攻击
   * @param dist 双方水平距离
   */
  private think(dist: number): void {
    this.thinkTimer = THINK_MIN + Math.floor(this.random() * (THINK_MAX - THINK_MIN + 1));

    if (this.attackCooldown > 0) {
      this.setPlan(dist > 220 ? 'approach' : 'wait', false, 10 + Math.floor(this.random() * 8));
      return;
    }

    /** 中远距离的行为骰点 */
    const farRoll = this.random();
    if (dist > 300) {
      this.setPlan('approach', true, 16 + Math.floor(this.random() * 12));
      return;
    }
    if (dist > 190) {
      if (farRoll < 0.14) {
        this.setPlan('jumpIn', false, 14);
        this.jumpTimer = 1;
      } else if (farRoll < 0.54) {
        this.setPlan('approach', false, 14);
      } else if (farRoll < 0.78) {
        this.setPlan('approach', true, 14);
      } else if (farRoll < 0.9) {
        this.setPlan('wait', false, 10);
      } else {
        this.setPlan('retreat', false, 12);
      }
      return;
    }

    /** 近身时的出招骰点 */
    const attackRoll = this.random();
    if (attackRoll < 0.78) {
      /** 按当前距离能打到的攻击槽位 */
      const slot = this.chooseAttackSlot(dist);
      if (slot !== null) {
        this.attackSlot = slot;
        this.attackCooldown = ATTACK_COOLDOWN_MIN
          + Math.floor(this.random() * (ATTACK_COOLDOWN_MAX - ATTACK_COOLDOWN_MIN));
        this.setPlan('wait', false, 6);
        return;
      }
    }

    /** 近身但不出招时的走位骰点 */
    const moveRoll = this.random();
    if (moveRoll < 0.42) {
      this.setPlan('retreat', false, 12 + Math.floor(this.random() * 8));
    } else if (moveRoll < 0.62) {
      this.setPlan('guard', false, 10 + Math.floor(this.random() * 8));
    } else if (moveRoll < 0.86) {
      this.setPlan('wait', false, 8 + Math.floor(this.random() * 6));
    } else {
      this.setPlan('approach', false, 12);
    }
  }

  /**
   * 按距离挑选一个能打到的攻击槽位
   * @param dist 双方水平距离
   * @returns 攻击槽位，距离过远时返回 null
   */
  private chooseAttackSlot(dist: number): AttackSlot | null {
    /** 槽位权重骰点 */
    const roll = this.random();
    if (dist <= 96) {
      if (roll < 0.35) {
        return 'lightPunch';
      }
      if (roll < 0.65) {
        return 'lightKick';
      }
      return 'heavyAttack';
    }
    if (dist <= 150) {
      if (roll < 0.3) {
        return 'lightPunch';
      }
      if (roll < 0.6) {
        return 'lightKick';
      }
      return 'heavyKick';
    }
    if (dist <= 175) {
      return roll < 0.8 ? 'heavyKick' : 'lightPunch';
    }
    return null;
  }

  /**
   * 设置地面行动计划与持续时间
   * @param plan 行动计划
   * @param run 是否按住跑步键
   * @param duration 持续帧数
   */
  private setPlan(plan: GroundPlan, run: boolean, duration: number): void {
    this.plan = plan;
    this.runPlan = run;
    this.planTimer = duration;
  }

  /**
   * 把当前计划转换为本帧移动方向
   * @param toward 指向对手的方向
   * @param away 背离对手的方向
   */
  private applyPlan(toward: -1 | 1, away: -1 | 1): void {
    this.runHeld = false;
    if (this.plan === 'approach') {
      this.moveX = toward;
      this.runHeld = this.runPlan;
      return;
    }
    if (this.plan === 'retreat' || this.plan === 'guard') {
      this.moveX = away;
      return;
    }
    this.moveX = 0;
  }

  /** 把内部状态汇总成单帧原始输入，并清空一次性按键 */
  private buildInput(): RawInput {
    /** 交给内核的本帧输入 */
    const input: RawInput = {
      left: this.moveX === -1,
      right: this.moveX === 1,
      up: this.jumpTimer > 0,
      run: this.runHeld,
      lightPunch: this.attackSlot === 'lightPunch',
      lightKick: this.attackSlot === 'lightKick',
      heavyAttack: this.attackSlot === 'heavyAttack',
      heavyKick: this.attackSlot === 'heavyKick',
    };
    this.attackSlot = null;
    return input;
  }
}