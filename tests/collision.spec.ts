import { describe, expect, it } from 'vitest';
import { Game, neutralInput } from '../src/game/core/game';
import { createGameConfig } from '../src/game/data/index';
import { PUSHBOX_WIDTH, STAGE_HALF_WIDTH } from '../src/game/core/constants';
import type { RawInput } from '../src/game/core/types';

/**
 * 构造带部分按键的原始输入
 * @param partial 需要按下的按键
 */
function raw(partial: Partial<RawInput>): RawInput {
  return { ...neutralInput(), ...partial };
}

describe('角色推挤', () => {
  it('持续朝对手行走不会穿过或重叠', () => {
    const game = new Game(createGameConfig());
    const [p1, p2] = game.actors;
    const p2StartX = p2.pos.x;

    for (let i = 0; i < 240; i += 1) {
      game.step(raw({ right: true }), neutralInput());
    }

    expect(p1.pos.x).toBeLessThan(p2.pos.x);
    expect(p2.pos.x - p1.pos.x).toBeGreaterThanOrEqual(PUSHBOX_WIDTH - 0.001);
    expect(p2.pos.x).toBe(p2StartX);
  });

  it('P2 朝对手行走只会被自己挡住，不会推动 P1', () => {
    const game = new Game(createGameConfig());
    const [p1, p2] = game.actors;
    const p1StartX = p1.pos.x;

    for (let i = 0; i < 240; i += 1) {
      game.step(neutralInput(), raw({ left: true }));
    }

    expect(p1.pos.x).toBeLessThan(p2.pos.x);
    expect(p2.pos.x - p1.pos.x).toBeGreaterThanOrEqual(PUSHBOX_WIDTH - 0.001);
    expect(p1.pos.x).toBe(p1StartX);
  });

  it('双方相向行走各自被自己挡住，不会互相推开', () => {
    const game = new Game(createGameConfig());
    const [p1, p2] = game.actors;

    for (let i = 0; i < 240; i += 1) {
      game.step(raw({ right: true }), raw({ left: true }));
    }

    expect(p2.pos.x - p1.pos.x).toBeGreaterThanOrEqual(PUSHBOX_WIDTH - 0.001);
    expect(p1.pos.x).toBeGreaterThan(-140);
    expect(p2.pos.x).toBeLessThan(140);
  });

  it('对手贴边时也不会被挤穿', () => {
    const game = new Game(createGameConfig());
    const [p1, p2] = game.actors;
    p2.pos.x = STAGE_HALF_WIDTH - 10;

    for (let i = 0; i < 600; i += 1) {
      game.step(raw({ right: true }), neutralInput());
    }

    expect(p1.pos.x).toBeLessThan(p2.pos.x);
    expect(p2.pos.x - p1.pos.x).toBeGreaterThanOrEqual(PUSHBOX_WIDTH - 0.001);
    expect(p2.pos.x).toBeLessThanOrEqual(STAGE_HALF_WIDTH);
  });
});