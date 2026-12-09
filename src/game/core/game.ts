import {
  DEFAULT_MAX_HP,
  DEFAULT_SPAWN_DISTANCE,
} from './constants';
import { createActor } from './actor';
import { feedInput } from './inputBuffer';
import { resolveHits } from './hitResolver';
import {
  forceEnter,
  startAction,
  stepActor,
  type AgentContext,
} from './actionRunner';
import type {
  ActionDef,
  ActionId,
  Actor,
  ActorSnapshot,
  CharacterSetup,
  GameConfig,
  HitEvent,
  MoveMapping,
  PlayerId,
  RawInput,
  UiSnapshot,
} from './types';

/** 默认按键动作映射 */
const DEFAULT_MOVES: MoveMapping = {
  idle: 'idle',
  walkForward: 'walk_f',
  walkBackward: 'walk_b',
  guard: 'guard',
  runForward: 'run',
  jump: 'jump_start',
  lightPunch: 'light_1',
  airLightPunch: 'jump_light',
  lightKick: 'light_kick',
  airLightKick: 'jump_kick',
  heavyAttack: 'heavy_1',
  heavyKick: 'heavy_kick',
  airHeavyKick: 'heavy_jump_kick',
};

/** 默认角色配置 */
const DEFAULT_CHARACTER: CharacterSetup = {
  name: 'default',
  atlasId: null,
  moves: DEFAULT_MOVES,
};

/** 游戏调试状态的运行时容器 */
export interface GameDebugState {
  /** 是否绘制攻击框 */
  showHitboxes: boolean;
  /** 是否绘制受击框 */
  showHurtboxes: boolean;
  /** 缺失精灵帧清单 */
  missingSprites: string[];
}

/** 构造一个无按键的原始输入 */
export function neutralInput(): RawInput {
  return {
    left: false,
    right: false,
    up: false,
    run: false,
    lightPunch: false,
    lightKick: false,
    heavyAttack: false,
    heavyKick: false,
  };
}

/**
 * 对一串字符串做 FNV-1a 32 位哈希
 * @param text 需要哈希的文本
 */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** 游戏内核：组装单帧推进流程并产出只读快照 */
export class Game {
  /** 双角色状态 */
  actors: [Actor, Actor];

  /** 全局帧号 */
  frame: number = 0;

  /** 暂停标志，由外部循环读取 */
  paused: boolean = false;

  /** 调试状态 */
  debug: GameDebugState = {
    showHitboxes: false,
    showHurtboxes: false,
    missingSprites: [],
  };

  /** 尚未被渲染层取走的命中事件 */
  private pendingHitEvents: HitEvent[] = [];

  /** 原始启动配置 */
  private readonly config: GameConfig;

  /** 动作注册表 */
  private readonly actionsById: Map<ActionId, ActionDef>;

  /** 动作查找函数 */
  private readonly lookup: (id: ActionId) => ActionDef;

  /** 双角色配置 */
  private readonly characters: [CharacterSetup, CharacterSetup];

  /** 每角色推进上下文 */
  private readonly contexts: [AgentContext, AgentContext];

  /**
   * 创建游戏内核
   * @param config 游戏启动配置
   */
  constructor(config: GameConfig) {
    this.config = config;
    this.actionsById = new Map<ActionId, ActionDef>();
    for (const action of config.actions) {
      this.actionsById.set(action.id, action);
    }

    this.lookup = (id: ActionId): ActionDef => {
      const def = this.actionsById.get(id);
      if (!def) {
        throw new Error(`未找到动作定义: ${id}`);
      }
      return def;
    };

    this.characters = config.characters ?? [DEFAULT_CHARACTER, DEFAULT_CHARACTER];
    this.contexts = [
      { lookup: this.lookup, moves: this.characters[0].moves },
      { lookup: this.lookup, moves: this.characters[1].moves },
    ];

    this.actors = this.createActors();
    this.startInitialActions();
  }

  /** 按配置构造双角色 */
  private createActors(): [Actor, Actor] {
    const spawnDistance = this.config.spawnDistance ?? DEFAULT_SPAWN_DISTANCE;
    const maxHp = this.config.maxHp ?? DEFAULT_MAX_HP;
    return [
      createActor(0, -spawnDistance, 1, maxHp, this.characters[0].atlasId, this.characters[0].tint ?? 1),
      createActor(1, spawnDistance, -1, maxHp, this.characters[1].atlasId, this.characters[1].tint ?? 1),
    ];
  }

  /** 让双角色从待机动作开始 */
  private startInitialActions(): void {
    startAction(this.actors[0], this.lookup(this.contexts[0].moves.idle), 0, false);
    startAction(this.actors[1], this.lookup(this.contexts[1].moves.idle), 0, false);
  }

  /**
   * 推进一个逻辑帧
   * @param p1 P1 本帧原始输入
   * @param p2 P2 本帧原始输入
   */
  step(p1: RawInput, p2: RawInput): void {
    const inputs: [RawInput, RawInput] = [p1, p2];

    for (let i = 0; i < 2; i += 1) {
      const actor = this.actors[i];
      const opponent = this.actors[i === 0 ? 1 : 0];
      feedInput(actor, inputs[i], this.frame);
      stepActor(actor, opponent, this.contexts[i], this.frame);
    }

    resolveHits(this.actors, this.lookup, this.frame, this.pendingHitEvents);
    this.updateComboWindows();
    this.applyKnockout();
    this.frame += 1;
  }

  /** 递减连段保持时间，超时清零连段数 */
  private updateComboWindows(): void {
    for (const actor of this.actors) {
      if (actor.comboWindow > 0) {
        actor.comboWindow -= 1;
        if (actor.comboWindow === 0) {
          actor.combo = 0;
        }
      }
    }
  }

  /** 血量归零时强制切入 KO 动作，已在死亡流程（任意 ko 标签动作）中则保持原动作 */
  private applyKnockout(): void {
    for (const actor of this.actors) {
      if (actor.hp > 0) {
        continue;
      }
      if (actor.action && actor.action.def.tags.includes('ko')) {
        continue;
      }
      forceEnter(actor, 'ko', this.lookup, this.frame);
    }
  }

  /** 重置对局状态 */
  reset(): void {
    this.frame = 0;
    this.paused = false;
    this.pendingHitEvents = [];
    this.actors = this.createActors();
    this.startInitialActions();
    this.debug.missingSprites = [];
  }

  /** 取走并清空自上次调用以来累积的命中事件 */
  takeHitEvents(): HitEvent[] {
    const events = this.pendingHitEvents;
    this.pendingHitEvents = [];
    return events;
  }

  /**
   * 更新缺失精灵帧清单
   * @param list 缺失的帧名列表
   */
  setMissingSprites(list: string[]): void {
    this.debug.missingSprites = list;
  }

  /** 返回所有动作定义 */
  getActions(): ActionDef[] {
    return this.config.actions;
  }

  /** 返回双角色配置，供渲染层读取图集绑定 */
  getCharacterSetups(): [CharacterSetup, CharacterSetup] {
    return this.characters;
  }

  /** 产出 UI 只读快照 */
  snapshot(): UiSnapshot {
    const actorSnapshots: ActorSnapshot[] = [];
    for (let i = 0; i < 2; i += 1) {
      const actor = this.actors[i];
      const instance = actor.action;
      actorSnapshots.push({
        id: actor.id as PlayerId,
        hp: actor.hp,
        maxHp: actor.maxHp,
        actionId: instance ? instance.def.id : null,
        actionFrame: instance ? instance.frame : 0,
        actionFrames: instance ? instance.def.frames : 0,
        hitstop: actor.hitstop,
        combo: actor.combo,
        lastHitZone: instance ? instance.lastHitZone : 'whiff',
      });
    }

    return {
      frame: this.frame,
      paused: this.paused,
      actors: actorSnapshots,
      debug: {
        showHitboxes: this.debug.showHitboxes,
        showHurtboxes: this.debug.showHurtboxes,
        missingSprites: [...this.debug.missingSprites],
      },
    };
  }

  /** 释放内核持有的临时资源 */
  dispose(): void {
    this.debug.missingSprites = [];
  }
}

/**
 * 计算内核状态哈希，用于确定性回归
 * @param game 需要哈希的游戏实例
 */
export function hashState(game: Game): number {
  const parts: string[] = [String(game.frame)];
  for (const actor of game.actors) {
    const instance = actor.action;
    parts.push(
      String(actor.id),
      String(actor.facing),
      actor.pos.x.toFixed(3),
      actor.pos.y.toFixed(3),
      actor.vel.x.toFixed(3),
      actor.vel.y.toFixed(3),
      String(actor.hp),
      String(actor.hitstop),
      instance ? instance.def.id : '-',
      instance ? String(instance.frame) : '-',
      instance ? instance.lastHitZone : '-',
    );
  }
  return fnv1a(parts.join('|'));
}

/** 每帧输入脚本 */
export interface ScriptFrame {
  /** P1 输入 */
  p1: RawInput;
  /** P2 输入 */
  p2: RawInput;
}

/**
 * 无渲染运行一段输入脚本，回放每帧状态哈希
 * @param game 已创建的游戏实例
 * @param script 逐帧输入脚本
 * @param frames 需要推进的总帧数
 */
export function runHeadless(
  game: Game,
  script: readonly ScriptFrame[],
  frames: number,
): number[] {
  const hashes: number[] = [];
  for (let i = 0; i < frames; i += 1) {
    const frameInput = script[i] ?? { p1: neutralInput(), p2: neutralInput() };
    game.step(frameInput.p1, frameInput.p2);
    hashes.push(hashState(game));
  }
  return hashes;
}
