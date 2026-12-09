import {
  HEAVY_ATTACK_PRESS_PRIORITY,
  HEAVY_KICK_PRESS_PRIORITY,
  INPUT_BUFFER_FRAMES,
  LIGHT_KICK_PRESS_PRIORITY,
  LIGHT_PUNCH_PRESS_PRIORITY,
} from './constants';
import type {
  Actor,
  BufferedPress,
  InputBuffer,
  RawInput,
} from './types';

/** 创建空输入缓冲 */
export function createInputBuffer(): InputBuffer {
  return {
    presses: [],
    jumpFrame: null,
  };
}

/**
 * 采样一帧原始输入，记录按键沿与跳跃沿
 * @param actor 需要写入输入的角色
 * @param raw 本帧原始输入
 * @param globalFrame 当前全局帧号
 */
export function feedInput(
  actor: Actor,
  raw: RawInput,
  globalFrame: number,
): void {
  const prev = actor.lastRawInput;

  if (raw.lightPunch && !prev.lightPunch) {
    actor.input.presses.push({
      frame: globalFrame,
      slot: 'lightPunch',
      priority: LIGHT_PUNCH_PRESS_PRIORITY,
    });
  }

  if (raw.lightKick && !prev.lightKick) {
    actor.input.presses.push({
      frame: globalFrame,
      slot: 'lightKick',
      priority: LIGHT_KICK_PRESS_PRIORITY,
    });
  }

  if (raw.heavyAttack && !prev.heavyAttack) {
    actor.input.presses.push({
      frame: globalFrame,
      slot: 'heavyAttack',
      priority: HEAVY_ATTACK_PRESS_PRIORITY,
    });
  }

  if (raw.heavyKick && !prev.heavyKick) {
    actor.input.presses.push({
      frame: globalFrame,
      slot: 'heavyKick',
      priority: HEAVY_KICK_PRESS_PRIORITY,
    });
  }

  if (raw.up && !prev.up) {
    actor.input.jumpFrame = globalFrame;
  }

  actor.lastRawInput = raw;
}

/**
 * 清理过期按键并返回按优先级降序排列的候选
 * @param actor 需要读取输入缓冲的角色
 * @param globalFrame 当前全局帧号
 */
export function peekPresses(actor: Actor, globalFrame: number): BufferedPress[] {
  const presses = actor.input.presses;
  let writeIndex = 0;
  for (let i = 0; i < presses.length; i += 1) {
    const press = presses[i];
    if (globalFrame - press.frame < INPUT_BUFFER_FRAMES) {
      presses[writeIndex] = press;
      writeIndex += 1;
    }
  }
  presses.length = writeIndex;
  presses.sort((a, b) => b.priority - a.priority);
  return presses;
}

/**
 * 从输入缓冲中移除已消费的按键沿
 * @param actor 持有输入缓冲的角色
 * @param press 已消费的按键沿
 */
export function consumePress(actor: Actor, press: BufferedPress): void {
  const index = actor.input.presses.indexOf(press);
  if (index >= 0) {
    actor.input.presses.splice(index, 1);
  }
}

/**
 * 判断缓冲中是否有仍有效的跳跃沿，过期即清除
 * @param actor 需要读取跳跃沿的角色
 * @param globalFrame 当前全局帧号
 */
export function peekJumpPress(actor: Actor, globalFrame: number): boolean {
  const frame = actor.input.jumpFrame;
  if (frame === null) {
    return false;
  }
  if (globalFrame - frame >= INPUT_BUFFER_FRAMES) {
    actor.input.jumpFrame = null;
    return false;
  }
  return true;
}

/**
 * 起跳成功后清除跳跃沿
 * @param actor 持有输入缓冲的角色
 */
export function consumeJumpPress(actor: Actor): void {
  actor.input.jumpFrame = null;
}
