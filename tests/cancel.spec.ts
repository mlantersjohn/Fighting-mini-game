import { describe, expect, it } from 'vitest';
import { canEnter, startAction } from '../src/game/core/actionRunner';
import { createActor } from '../src/game/core/actor';
import { tagMatches } from '../src/game/core/tags';
import type { ActionDef } from '../src/game/core/types';

/** 轻拳测试动作，取消窗口与文档示例一致 */
const light: ActionDef = {
  id: 'light_1',
  frames: 18,
  tags: ['attack', 'attack.light'],
  segments: [
    { from: 0, to: 4, cancel: { tags: [] } },
    { from: 4, to: 7, cancel: { tags: ['attack.heavy', 'special'] } },
    { from: 7, to: 18, cancel: { tags: ['special'] } },
  ],
};

/** 重拳测试动作 */
const heavy: ActionDef = {
  id: 'heavy_1',
  frames: 30,
  tags: ['attack', 'attack.heavy'],
  segments: [
    { from: 0, to: 30, cancel: { tags: [] } },
  ],
};

/** 待机测试动作，帧段使用通配取消 */
const idle: ActionDef = {
  id: 'idle',
  frames: 60,
  tags: ['idle'],
  loop: true,
  guard: true,
  segments: [
    { from: 0, to: 60, cancel: { tags: ['*'] } },
  ],
};

/** 仅命中后允许取消的测试动作 */
const hitOnlyCancel: ActionDef = {
  id: 'hit_only_cancel',
  frames: 12,
  tags: ['attack', 'attack.light'],
  segments: [
    { from: 0, to: 12, cancel: { tags: ['attack.heavy'], on: ['hit'] } },
  ],
};

/** 受击僵直测试动作 */
const hitstun: ActionDef = {
  id: 'hit_light',
  frames: 14,
  tags: ['hitstun'],
  segments: [
    { from: 0, to: 14, cancel: { tags: [] } },
  ],
};

/**
 * 创建一个已经处于指定动作帧的角色
 * @param def 动作定义
 * @param frame 动作帧号
 */
function actorAt(def: ActionDef, frame: number) {
  const actor = createActor(0, 0, 1);
  startAction(actor, def, 0, false);
  if (actor.action) {
    actor.action.frame = frame;
  }
  return actor;
}

describe('取消系统', () => {
  it('活跃帧首帧与末帧可取消，窗口外不可取消', () => {
    expect(canEnter(actorAt(light, 4), heavy)).toBe(true);
    expect(canEnter(actorAt(light, 6), heavy)).toBe(true);
    expect(canEnter(actorAt(light, 3), heavy)).toBe(false);
    expect(canEnter(actorAt(light, 7), heavy)).toBe(false);
  });

  it('同一动作不能自我取消', () => {
    expect(canEnter(actorAt(light, 4), light)).toBe(false);
  });

  it('on: [hit] 在空挥时拒绝取消，命中后放开', () => {
    const actor = actorAt(hitOnlyCancel, 5);
    expect(canEnter(actor, heavy)).toBe(false);
    if (actor.action) {
      actor.action.lastHitZone = 'hit';
    }
    expect(canEnter(actor, heavy)).toBe(true);
  });

  it('待机动作的通配取消随时可用', () => {
    expect(canEnter(actorAt(idle, 30), light)).toBe(true);
  });

  it('受击动作无法被玩家输入打断', () => {
    expect(canEnter(actorAt(hitstun, 3), light)).toBe(false);
  });

  it('无动作时可直接起手', () => {
    const actor = createActor(0, 0, 1);
    expect(canEnter(actor, light)).toBe(true);
  });
});

describe('标签匹配', () => {
  it('父级标签可匹配子级标签', () => {
    expect(tagMatches('attack', 'attack.light')).toBe(true);
    expect(tagMatches('attack.light', 'attack.light')).toBe(true);
    expect(tagMatches('attack.light', 'attack')).toBe(false);
  });

  it('星号匹配一切', () => {
    expect(tagMatches('*', 'attack.heavy')).toBe(true);
    expect(tagMatches('*', 'hitstun')).toBe(true);
  });
});
