import { BLOCK_CHIP_RATE, COMBO_WINDOW_FRAMES, DEFAULT_HURTBOX } from './constants';
import { overlap, toWorld } from './math';
import { activeHits, forceEnter, segmentAt } from './actionRunner';
import type {
  ActionLookup,
  Actor,
  Box2,
  HitDef,
  HitEvent,
  HitZone,
  Vec2,
} from './types';

/** 默认受击框列表，避免重复分配 */
const defaultHurtboxes: readonly Box2[] = [DEFAULT_HURTBOX];

/** 攻击框世界坐标临时对象 */
const scratchAttackBox: Box2 = { x: 0, y: 0, w: 0, h: 0 };

/** 受击框世界坐标临时对象 */
const scratchHurtBox: Box2 = { x: 0, y: 0, w: 0, h: 0 };

/** 本帧待结算的命中候选 */
interface HitCandidate {
  /** 攻击方 */
  attacker: Actor;
  /** 受击方 */
  defender: Actor;
  /** 命中的判定定义 */
  hit: HitDef;
  /** 同帧命中优先级 */
  priority: number;
}

/** 复用的候选列表，避免逐帧分配 */
const candidates: HitCandidate[] = [];

/**
 * 判断角色当前帧段是否完全无敌
 * @param actor 需要检查的角色
 */
function isInvulnerable(actor: Actor): boolean {
  const instance = actor.action;
  if (!instance) {
    return false;
  }
  const segment = segmentAt(instance.def, instance.frame);
  return segment?.invuln === true;
}

/**
 * 判断角色是否已进入死亡流程，死亡后不再接受命中
 * @param actor 需要检查的角色
 */
function isKnockedOut(actor: Actor): boolean {
  const instance = actor.action;
  return instance !== null && instance.def.tags.includes('ko');
}

/**
 * 读取角色当前的本地受击框列表
 * @param actor 需要读取的角色
 */
function hurtboxesOf(actor: Actor): readonly Box2[] {
  const instance = actor.action;
  if (instance && instance.def.hurtboxes && instance.def.hurtboxes.length > 0) {
    return instance.def.hurtboxes;
  }
  return defaultHurtboxes;
}

/**
 * 判断攻击框与受击框是否发生重叠
 * @param attacker 攻击方
 * @param defender 受击方
 * @param hit 攻击判定
 */
function hitTouches(attacker: Actor, defender: Actor, hit: HitDef): boolean {
  const attackBox = toWorld(hit.box, attacker, scratchAttackBox);
  for (const box of hurtboxesOf(defender)) {
    const hurtBox = toWorld(box, defender, scratchHurtBox);
    if (overlap(attackBox, hurtBox)) {
      return true;
    }
  }
  return false;
}

/**
 * 判断受击方是否正在格挡
 * @param defender 受击方
 * @param attacker 攻击方
 */
function isBlocking(defender: Actor, attacker: Actor): boolean {
  const instance = defender.action;
  if (!instance || !instance.def.guard) {
    return false;
  }
  if (!defender.grounded || defender.hitstop > 0) {
    return false;
  }
  const attackerOnRight = attacker.pos.x >= defender.pos.x;
  return attackerOnRight
    ? defender.lastRawInput.left
    : defender.lastRawInput.right;
}

/**
 * 尝试消耗一次霸体，成功时本次命中不进入硬直
 * @param defender 受击方
 */
function tryArmor(defender: Actor): boolean {
  const instance = defender.action;
  if (!instance || instance.armorLeft <= 0) {
    return false;
  }
  const segment = segmentAt(instance.def, instance.frame);
  if (!segment || !segment.armor) {
    return false;
  }
  instance.armorLeft -= 1;
  return true;
}

/**
 * 计算命中点：取攻击框与受击框交集中心，无交集时退回受击方胸口
 * @param attacker 攻击方
 * @param defender 受击方
 * @param hit 命中的攻击判定
 */
function contactPoint(attacker: Actor, defender: Actor, hit: HitDef): Vec2 {
  const attackBox = toWorld(hit.box, attacker, scratchAttackBox);
  for (const box of hurtboxesOf(defender)) {
    const hurtBox = toWorld(box, defender, scratchHurtBox);
    const left = Math.max(attackBox.x, hurtBox.x);
    const right = Math.min(attackBox.x + attackBox.w, hurtBox.x + hurtBox.w);
    const bottom = Math.max(attackBox.y, hurtBox.y);
    const top = Math.min(attackBox.y + attackBox.h, hurtBox.y + hurtBox.h);
    if (right >= left && top >= bottom) {
      return { x: (left + right) / 2, y: (bottom + top) / 2 };
    }
  }
  return { x: defender.pos.x, y: defender.pos.y + 120 };
}

/**
 * 结算一次命中：格挡、霸体、伤害、硬直、顿帧、击退与浮空
 * @param attacker 攻击方
 * @param defender 受击方
 * @param hit 命中的判定
 * @param lookup 动作查找函数
 * @param globalFrame 当前全局帧号
 * @param events 本帧命中事件输出列表
 */
function applyHit(
  attacker: Actor,
  defender: Actor,
  hit: HitDef,
  lookup: ActionLookup,
  globalFrame: number,
  events: HitEvent[],
): void {
  const attackerInstance = attacker.action;
  if (!attackerInstance) {
    return;
  }

  const blocked = isBlocking(defender, attacker);
  const armored = !blocked && tryArmor(defender);
  attackerInstance.hitDone.add(hit.id);

  const zone: HitZone = blocked ? 'block' : 'hit';
  attackerInstance.lastHitZone = zone;
  attacker.hitstop = hit.hitstop[0];
  defender.hitstop = hit.hitstop[1];

  /** 格挡削减：按原伤害的一小部分掉血，向上取整 */
  const chip = Math.ceil(hit.damage * BLOCK_CHIP_RATE);

  events.push({
    frame: globalFrame,
    attacker: attacker.id,
    defender: defender.id,
    zone,
    damage: blocked ? chip : hit.damage,
    point: contactPoint(attacker, defender, hit),
    facing: defender.facing,
  });

  if (!blocked) {
    defender.hp = Math.max(0, defender.hp - hit.damage);
    attacker.combo += 1;
    attacker.comboWindow = COMBO_WINDOW_FRAMES;
  } else {
    defender.hp = Math.max(0, defender.hp - chip);
  }

  if (!armored) {
    const nextAction = blocked ? hit.blockstun : hit.hitstun;
    forceEnter(defender, nextAction, lookup, globalFrame);
    if (defender.action) {
      defender.action.lastHitZone = zone;
    }
  }

  const pushDirection = defender.pos.x >= attacker.pos.x ? 1 : -1;
  /** 本帧施加的水平击退速度，格挡时优先取独立的格挡击退 */
  const knockback = blocked ? hit.blockPushback ?? hit.pushback : hit.pushback;
  defender.vel.x = pushDirection * knockback;
  attacker.vel.x -= pushDirection * hit.selfPushback;

  if (hit.launch !== undefined) {
    defender.vel.y = hit.launch;
    defender.grounded = false;
  }
}

/**
 * 收集并结算本帧所有攻击命中
 * @param actors 双角色
 * @param lookup 动作查找函数
 * @param globalFrame 当前全局帧号
 * @param events 本帧命中事件输出列表，供渲染层生成特效
 */
export function resolveHits(
  actors: readonly [Actor, Actor],
  lookup: ActionLookup,
  globalFrame: number,
  events: HitEvent[],
): void {
  candidates.length = 0;

  for (const attacker of actors) {
    const instance = attacker.action;
    if (!instance || attacker.hitstop > 0) {
      continue;
    }

    const defender = attacker.id === 0 ? actors[1] : actors[0];
    if (defender.hitstop > 0 || isInvulnerable(defender) || isKnockedOut(defender)) {
      continue;
    }

    const hits = activeHits(instance.def, instance.frame);
    for (const hit of hits) {
      if (instance.hitDone.has(hit.id)) {
        continue;
      }
      if (!hitTouches(attacker, defender, hit)) {
        continue;
      }
      candidates.push({
        attacker,
        defender,
        hit,
        priority: hit.priority,
      });
    }
  }

  if (candidates.length === 0) {
    return;
  }

  let maxPriority = Number.NEGATIVE_INFINITY;
  for (const candidate of candidates) {
    maxPriority = Math.max(maxPriority, candidate.priority);
  }

  for (const candidate of candidates) {
    if (candidate.priority === maxPriority) {
      applyHit(
        candidate.attacker,
        candidate.defender,
        candidate.hit,
        lookup,
        globalFrame,
        events,
      );
    }
  }
}
