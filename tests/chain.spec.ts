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

describe('连击衔接与走位', () => {
  it('按住方向连击时，缓冲中的下一招直接衔接，不产生位移', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];
    const startX = p1.pos.x;

    game.step(raw({ right: true, run: true, lightPunch: true }), neutralInput());
    expect(p1.action?.def.id).toBe('light_1');
    const firstStartedAt = p1.action?.startedAt;

    for (let i = 0; i < 10; i += 1) {
      game.step(raw({ right: true, run: true }), neutralInput());
    }

    game.step(raw({ right: true, run: true, lightPunch: true }), neutralInput());

    let chained = false;
    let moved = false;
    for (let i = 0; i < 10; i += 1) {
      game.step(raw({ right: true, run: true }), neutralInput());
      if (p1.action?.def.id === 'light_1' && p1.action.startedAt !== firstStartedAt) {
        chained = true;
        break;
      }
      if (p1.action?.def.id === 'walk_f' || p1.action?.def.id === 'run') {
        moved = true;
      }
    }

    expect(chained).toBe(true);
    expect(moved).toBe(false);
    expect(p1.pos.x).toBeCloseTo(startX, 5);
  });

  it('从跑动起手攻击会急停，不再带着惯性滑行', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];
    game.actors[1].pos.x = 400;

    for (let i = 0; i < 20; i += 1) {
      game.step(raw({ right: true, run: true }), neutralInput());
    }
    expect(p1.action?.def.id).toBe('run');

    const startX = p1.pos.x;
    game.step(raw({ right: true, run: true, lightPunch: true }), neutralInput());
    expect(p1.action?.def.id).toBe('light_1');

    for (let i = 0; i < 11; i += 1) {
      game.step(raw({ right: true, run: true }), neutralInput());
    }

    expect(p1.pos.x).toBeCloseTo(startX, 5);
  });

  it('没有后续攻击指令时，收招后照常按方向移动', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];
    const startX = p1.pos.x;

    game.step(raw({ right: true, lightPunch: true }), neutralInput());
    for (let i = 0; i < 20; i += 1) {
      game.step(raw({ right: true }), neutralInput());
    }

    expect(p1.action?.def.id).toBe('walk_f');
    expect(p1.pos.x).toBeGreaterThan(startX);
  });
});