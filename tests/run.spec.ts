import { describe, expect, it } from 'vitest';
import { Game, neutralInput } from '../src/game/core/game';
import { createGameConfig } from '../src/game/data/index';
import type { RawInput } from '../src/game/core/types';

/**
 * 构造带部分按键的原始输入
 * @param partial 需要按下的按键
 */
function raw(partial: Partial<RawInput>): RawInput {
  return { ...neutralInput(), ...partial };
}

describe('跑步', () => {
  it('按住疾跑键朝前移动进入跑步，速度高于走路', () => {
    const walkGame = new Game(createGameConfig());
    const walker = walkGame.actors[0];
    const walkStart = walker.pos.x;
    for (let i = 0; i < 30; i += 1) {
      walkGame.step(raw({ right: true }), neutralInput());
    }
    const walkDistance = walker.pos.x - walkStart;

    const runGame = new Game(createGameConfig());
    const runner = runGame.actors[0];
    const runStart = runner.pos.x;
    for (let i = 0; i < 30; i += 1) {
      runGame.step(raw({ right: true, run: true }), neutralInput());
    }

    expect(runner.action?.def.id).toBe('run');
    expect(runner.pos.x - runStart).toBeGreaterThan(walkDistance);
  });

  it('只有方向没有疾跑键时不进入跑步', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    for (let i = 0; i < 10; i += 1) {
      game.step(raw({ right: true }), neutralInput());
    }

    expect(p1.action?.def.id).toBe('walk_f');
  });

  it('朝后或原地按住疾跑键不会跑步', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    for (let i = 0; i < 10; i += 1) {
      game.step(raw({ run: true }), neutralInput());
    }
    expect(p1.action?.def.id).toBe('idle');

    for (let i = 0; i < 10; i += 1) {
      game.step(raw({ left: true, run: true }), neutralInput());
    }
    expect(p1.action?.def.id).toBe('walk_b');
  });
});