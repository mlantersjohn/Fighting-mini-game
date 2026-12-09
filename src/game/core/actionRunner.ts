import {
  AIR_ATTACK_MIN_HEIGHT,
  FALL_GRAVITY,
  GRAVITY,
  GROUND_FRICTION,
  PUSHBOX_WIDTH,
  STAGE_HALF_WIDTH,
  STEP_SECONDS,
} from './constants';
import { approach, clamp } from './math';
import { matchesAnyTag } from './tags';
import { consumeJumpPress, consumePress, peekJumpPress, peekPresses } from './inputBuffer';
import type {
  ActionDef,
  ActionId,
  ActionInstance,
  ActionLookup,
  Actor,
  BufferedPress,
  HitDef,
  MoveMapping,
  Segment,
} from './types';

/** 推进角色所需的上下文 */
export interface AgentContext {
  /** 动作查找函数 */
  lookup: ActionLookup;
  /** 按键动作映射 */
  moves: MoveMapping;
}

/**
 * 新建动作实例
 * @param def 静态动作定义
 * @param startedAt 起手时的全局帧号
 * @param forced 是否为系统强制切入
 */
export function createInstance(
  def: ActionDef,
  startedAt: number,
  forced: boolean,
): ActionInstance {
  let armorLeft = 0;
  for (const segment of def.segments) {
    armorLeft = Math.max(armorLeft, segment.armor ?? 0);
  }

  return {
    def,
    frame: 0,
    startedAt,
    hitDone: new Set<string>(),
    lastHitZone: 'whiff',
    armorLeft,
    launched: false,
    forced,
    dashLeft: def.dash?.distance ?? 0,
  };
}

/**
 * 查询动作当前帧所属的帧段
 * @param def 动作定义
 * @param frame 动作内帧号
 */
export function segmentAt(def: ActionDef, frame: number): Segment | undefined {
  return def.segments.find((segment) => frame >= segment.from && frame < segment.to);
}

/**
 * 判断实例是否属于可自由行动的循环动作（idle / move）
 * @param instance 动作实例
 */
export function isFreeAction(instance: ActionInstance): boolean {
  if (!instance.def.loop) {
    return false;
  }
  return instance.def.tags.includes('idle') || instance.def.tags.includes('move');
}

/**
 * 查询当前动作帧上生效的攻击判定
 * @param def 动作定义
 * @param frame 动作内帧号
 */
export function activeHits(def: ActionDef, frame: number): HitDef[] {
  const result: HitDef[] = [];
  for (const segment of def.segments) {
    if (!segment.hits) {
      continue;
    }
    for (const hit of segment.hits) {
      if (frame >= hit.from && frame < hit.to) {
        result.push(hit);
      }
    }
  }
  return result;
}

/**
 * 判断动作能否通过取消规则进入
 * @param actor 当前角色
 * @param next 想要进入的动作
 */
export function canEnter(actor: Actor, next: ActionDef): boolean {
  const current = actor.action;
  if (!current) {
    return true;
  }
  if (next.id === current.def.id) {
    return false;
  }
  if (!next.airOk && actor.pos.y > 0) {
    return false;
  }
  if (actor.pos.y > 0 && actor.pos.y < AIR_ATTACK_MIN_HEIGHT && next.tags.includes('attack')) {
    return false;
  }

  const segment = segmentAt(current.def, current.frame);
  if (!segment) {
    return false;
  }
  if (segment.cancel.tags.length === 0) {
    return false;
  }

  const zone = current.lastHitZone;
  if (segment.cancel.on && !segment.cancel.on.includes(zone)) {
    return false;
  }

  return matchesAnyTag(segment.cancel.tags, next.tags);
}

/**
 * 起手一个动作，替换当前实例
 * @param actor 目标角色
 * @param def 动作定义
 * @param globalFrame 当前全局帧号
 * @param forced 是否为系统强制切入
 */
export function startAction(
  actor: Actor,
  def: ActionDef,
  globalFrame: number,
  forced: boolean,
): void {
  const instance = createInstance(def, globalFrame, forced);
  actor.action = instance;

  if (def.tags.includes('attack') && actor.grounded) {
    actor.vel.x = 0;
  }

  if (def.jumpVelocity !== undefined && !def.prejumpFrames) {
    actor.vel.y = def.jumpVelocity;
    actor.grounded = false;
    instance.launched = true;
  }

  if (def.tags.includes('idle')) {
    actor.combo = 0;
  }
}

/**
 * 预备帧走完的起跳动作在此刻施加垂直初速度
 * @param actor 当前角色
 */
function launchJumpIfDue(actor: Actor): void {
  const instance = actor.action;
  if (!instance || instance.launched || instance.def.jumpVelocity === undefined) {
    return;
  }
  if (instance.frame < (instance.def.prejumpFrames ?? 0)) {
    return;
  }
  actor.vel.y = instance.def.jumpVelocity;
  actor.grounded = false;
  instance.launched = true;
}

/**
 * 系统强制切入动作，跳过取消检查
 * @param actor 目标角色
 * @param actionId 目标动作 id
 * @param lookup 动作查找函数
 * @param globalFrame 当前全局帧号
 */
export function forceEnter(
  actor: Actor,
  actionId: string,
  lookup: ActionLookup,
  globalFrame: number,
): void {
  startAction(actor, lookup(actionId), globalFrame, true);
}

/**
 * 仅在自由行动时自动面向对手
 * @param actor 需要更新朝向的角色
 * @param opponent 对手
 */
export function updateFacing(actor: Actor, opponent: Actor): void {
  const canTurn = !actor.action || isFreeAction(actor.action);
  if (!canTurn) {
    return;
  }
  actor.facing = opponent.pos.x >= actor.pos.x ? 1 : -1;
}

/**
 * 起跳瞬间按按住的方向设置水平初速度，按住跑步键且朝前时用跑步速度
 * @param actor 当前角色
 * @param ctx 推进上下文
 */
function applyJumpMomentum(actor: Actor, ctx: AgentContext): void {
  const raw = actor.lastRawInput;
  const direction = raw.right === raw.left ? 0 : raw.right ? 1 : -1;
  if (direction === 0) {
    return;
  }
  const moveId = raw.run && direction === actor.facing ? ctx.moves.runForward : ctx.moves.walkForward;
  const segment = segmentAt(ctx.lookup(moveId), 0);
  actor.vel.x = (segment?.vel?.vx ?? 0) * direction;
}

/**
 * 地面移动时把自身挡在对手推挤箱外，绝不移动对手
 * @param actor 当前角色
 * @param opponent 对手
 */
function clampAgainstOpponent(actor: Actor, opponent: Actor): void {
  if (!actor.grounded || !opponent.grounded) {
    return;
  }

  if (actor.pos.x < opponent.pos.x) {
    actor.pos.x = Math.min(actor.pos.x, opponent.pos.x - PUSHBOX_WIDTH);
  } else {
    actor.pos.x = Math.max(actor.pos.x, opponent.pos.x + PUSHBOX_WIDTH);
  }
}

/**
 * 按攻击槽位与当前离地状态解析出具体动作 id
 * @param actor 当前角色
 * @param moves 按键动作映射
 * @param slot 输入缓冲中的攻击槽位
 */
function resolveAttackMove(
  actor: Actor,
  moves: MoveMapping,
  slot: BufferedPress['slot'],
): ActionId {
  switch (slot) {
    case 'lightPunch':
      return actor.grounded ? moves.lightPunch : moves.airLightPunch;
    case 'lightKick':
      return actor.grounded ? moves.lightKick : moves.airLightKick;
    case 'heavyAttack':
      return moves.heavyAttack;
    case 'heavyKick':
      return actor.grounded ? moves.heavyKick : moves.airHeavyKick;
  }
}

/**
 * 从输入缓冲中挑选本帧可以通过取消检查的攻击动作
 * @param actor 当前角色
 * @param ctx 推进上下文
 * @param globalFrame 当前全局帧号
 */
function pickAttackAction(
  actor: Actor,
  ctx: AgentContext,
  globalFrame: number,
): ActionDef | null {
  const presses = peekPresses(actor, globalFrame);
  for (const press of presses) {
    /** 槽位与离地状态解析出的攻击动作；条件不满足时保留缓冲，落地后再解析 */
    const moveId = resolveAttackMove(actor, ctx.moves, press.slot);
    const def = ctx.lookup(moveId);
    if (canEnter(actor, def)) {
      consumePress(actor, press);
      return def;
    }
  }
  return null;
}

/**
 * 计算自由行动下期望的移动或待机动作
 * @param actor 当前角色
 * @param opponent 对手
 * @param ctx 推进上下文
 */
function desiredFreeAction(
  actor: Actor,
  opponent: Actor,
  ctx: AgentContext,
): ActionDef {
  const towardRight = opponent.pos.x >= actor.pos.x;
  const forwardHeld = towardRight ? actor.lastRawInput.right : actor.lastRawInput.left;
  const backwardHeld = towardRight ? actor.lastRawInput.left : actor.lastRawInput.right;

  if (forwardHeld && !backwardHeld) {
    if (actor.lastRawInput.run) {
      return ctx.lookup(ctx.moves.runForward);
    }
    return ctx.lookup(ctx.moves.walkForward);
  }
  if (backwardHeld && !forwardHeld) {
    /** 对手是否处于任意攻击动作中，不看距离 */
    const opponentAttacking = opponent.action !== null
      && opponent.action.def.tags.includes('attack');
    return ctx.lookup(opponentAttacking ? ctx.moves.guard : ctx.moves.walkBackward);
  }
  return ctx.lookup(ctx.moves.idle);
}

/**
 * 动作自然结束后立即接续待机或移动
 * @param actor 当前角色
 * @param opponent 对手
 * @param ctx 推进上下文
 * @param globalFrame 当前全局帧号
 */
function resumeFreeAction(
  actor: Actor,
  opponent: Actor,
  ctx: AgentContext,
  globalFrame: number,
): void {
  /** 是否还有仍在缓冲窗口内的攻击指令 */
  const hasQueuedAttack = peekPresses(actor, globalFrame).length > 0;
  const desired = hasQueuedAttack
    ? ctx.lookup(ctx.moves.idle)
    : desiredFreeAction(actor, opponent, ctx);
  startAction(actor, desired, globalFrame, false);
}

/**
 * 推进动作帧号，循环动作取模，非循环动作到达总帧数后结束
 * @param actor 需要推进的角色
 * @returns 动作是否已结束
 */
export function advanceAction(actor: Actor): boolean {
  const instance = actor.action;
  if (!instance) {
    return false;
  }

  if (instance.def.loop) {
    instance.frame = (instance.frame + 1) % instance.def.frames;
    return false;
  }

  instance.frame += 1;
  if (instance.frame >= instance.def.frames) {
    actor.action = null;
    return true;
  }
  return false;
}

/**
 * 应用当前帧的根位移
 * @param actor 当前角色
 */
function applyRootMotion(actor: Actor): void {
  const instance = actor.action;
  if (!instance || !instance.def.rootMotion) {
    return;
  }
  for (const key of instance.def.rootMotion) {
    if (key.frame === instance.frame) {
      actor.pos.x += key.dx * actor.facing;
      actor.pos.y += key.dy;
    }
  }
}

/**
 * 施加固定距离前冲，冲完前冻结水平与垂直速度，保证位移量与触发高度无关
 * @param actor 当前角色
 */
function applyDash(actor: Actor): void {
  const instance = actor.action;
  const dash = instance?.def.dash;
  if (!instance || !dash || instance.dashLeft <= 0) {
    return;
  }
  /** 本帧前冲距离，不超过剩余量 */
  const step = Math.min(dash.speed * STEP_SECONDS, instance.dashLeft);
  actor.vel.x = 0;
  actor.vel.y = 0;
  actor.pos.x = clamp(
    actor.pos.x + step * actor.facing,
    -STAGE_HALF_WIDTH,
    STAGE_HALF_WIDTH,
  );
  instance.dashLeft -= step;
}

/**
 * 推进物理：段速度、摩擦、重力、场地钳制、落地检测
 * @param actor 当前角色
 * @param opponent 对手
 */
function stepPhysics(actor: Actor, opponent: Actor): void {
  const instance = actor.action;
  const segment = instance ? segmentAt(instance.def, instance.frame) : undefined;
  /** 前冲剩余量未耗尽时冻结垂直方向 */
  const dashing = instance !== null && instance.dashLeft > 0;

  if (segment && segment.vel) {
    actor.vel.x = segment.vel.vx * actor.facing;
    if (segment.vel.vy !== undefined) {
      actor.vel.y = segment.vel.vy;
    }
  } else if (actor.grounded && instance?.def.jumpVelocity === undefined) {
    actor.vel.x = approach(actor.vel.x, 0, GROUND_FRICTION * STEP_SECONDS);
  }

  if (!actor.grounded && !dashing) {
    /** 当前阶段的重力加速度，上升时用常规值、下落时用更大的值 */
    const gravity = actor.vel.y > 0 ? GRAVITY : FALL_GRAVITY;
    actor.vel.y -= gravity * STEP_SECONDS;
  }

  actor.pos.x = clamp(
    actor.pos.x + actor.vel.x * STEP_SECONDS,
    -STAGE_HALF_WIDTH,
    STAGE_HALF_WIDTH,
  );
  actor.pos.y += actor.vel.y * STEP_SECONDS;

  if (actor.pos.y <= 0) {
    actor.pos.y = 0;
    actor.vel.y = 0;
    if (!actor.grounded) {
      actor.grounded = true;
      if (instance && instance.def.endsOnLand) {
        actor.action = null;
      }
    }
  } else {
    actor.grounded = false;
  }

  clampAgainstOpponent(actor, opponent);
}

/**
 * 推进单个角色一个逻辑帧
 * @param actor 需要推进的角色
 * @param opponent 对手
 * @param ctx 推进上下文
 * @param globalFrame 当前全局帧号
 */
export function stepActor(
  actor: Actor,
  opponent: Actor,
  ctx: AgentContext,
  globalFrame: number,
): void {
  if (actor.hitstop > 0) {
    actor.hitstop -= 1;
    return;
  }

  updateFacing(actor, opponent);

  const jumpPressed = peekJumpPress(actor, globalFrame);
  let started = false;

  const attack = pickAttackAction(actor, ctx, globalFrame);
  if (attack) {
    startAction(actor, attack, globalFrame, false);
    started = true;
  } else if (jumpPressed && actor.grounded) {
    const jumpDef = ctx.lookup(ctx.moves.jump);
    if (canEnter(actor, jumpDef)) {
      startAction(actor, jumpDef, globalFrame, false);
      applyJumpMomentum(actor, ctx);
      consumeJumpPress(actor);
      started = true;
    }
  }

  if (!started && (!actor.action || isFreeAction(actor.action))) {
    const desired = desiredFreeAction(actor, opponent, ctx);
    if (!actor.action) {
      startAction(actor, desired, globalFrame, false);
      started = true;
    } else if (actor.action.def.id !== desired.id && canEnter(actor, desired)) {
      startAction(actor, desired, globalFrame, false);
      started = true;
    }
  }

  if (!started && actor.action) {
    const ended = advanceAction(actor);
    if (ended) {
      /** 收招结束瞬间仍在缓冲中的攻击指令直接衔接下一招，不插入走位 */
      const queued = pickAttackAction(actor, ctx, globalFrame);
      if (queued) {
        startAction(actor, queued, globalFrame, false);
      }
    }
  }

  launchJumpIfDue(actor);

  if (!actor.action) {
    resumeFreeAction(actor, opponent, ctx, globalFrame);
  }

  /** 物理推进前的动作，用于判断落地衔接 */
  const actionBeforePhysics = actor.action;
  applyRootMotion(actor);
  applyDash(actor);
  stepPhysics(actor, opponent);

  if (actionBeforePhysics && actionBeforePhysics.def.endsOnLand && actor.grounded && !actor.action) {
    forceEnter(actor, actionBeforePhysics.def.onLand ?? ctx.moves.idle, ctx.lookup, globalFrame);
  } else if (!actor.action) {
    resumeFreeAction(actor, opponent, ctx, globalFrame);
  }
}
