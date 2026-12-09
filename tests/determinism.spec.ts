import { describe, expect, it } from 'vitest';
import { Game, neutralInput, runHeadless, type ScriptFrame } from '../src/game/core/game';
import { createGameConfig } from '../src/game/data/index';
import type { RawInput } from '../src/game/core/types';

/**
 * 构造带部分按键的原始输入
 * @param partial 需要按下的按键
 */
function raw(partial: Partial<RawInput>): RawInput {
  return { ...neutralInput(), ...partial };
}

/** 构造一段固定输入脚本，覆盖移动、攻击与跳跃 */
function buildScript(): ScriptFrame[] {
  const script: ScriptFrame[] = [];
  for (let i = 0; i < 180; i += 1) {
    const p1 = raw({
      right: i < 30,
      lightPunch: i === 20,
      up: i === 60,
      lightKick: i === 100,
      heavyAttack: i === 130,
      heavyKick: i === 150,
    });
    const p2 = raw({
      left: i > 40 && i < 90,
      up: i === 70,
      lightPunch: i === 110,
    });
    script.push({ p1, p2 });
  }
  return script;
}

/** 创建全新的默认对局 */
function createGame(): Game {
  return new Game(createGameConfig());
}

describe('确定性', () => {
  it('同一输入脚本运行两次得到完全一致的状态哈希', () => {
    const script = buildScript();
    const first = runHeadless(createGame(), script, 180);
    const second = runHeadless(createGame(), script, 180);
    expect(first).toEqual(second);
  });

  it('不同输入脚本会产生不同的状态序列', () => {
    const script = buildScript();
    const altered = script.map((frame) => ({ p1: raw({ left: true }), p2: frame.p2 }));
    const normal = runHeadless(createGame(), script, 180);
    const changed = runHeadless(createGame(), altered, 180);
    expect(normal).not.toEqual(changed);
  });
});
