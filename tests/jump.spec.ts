import { describe, expect, it } from 'vitest';
import { Game, neutralInput } from '../src/game/core/game';
import { createGameConfig } from '../src/game/data/index';
import { spriteFrameIndex } from '../src/game/render/spriteRenderer';
import type { RawInput } from '../src/game/core/types';

/**
 * 构造带部分按键的原始输入
 * @param partial 需要按下的按键
 */
function raw(partial: Partial<RawInput>): RawInput {
  return { ...neutralInput(), ...partial };
}

/** 起跳段跳跃帧名，0 号为地面预备帧，1~9 由垂直速度选帧 */
const JUMP_TAKEOFF_FRAMES = [
  'jump_0',
  'jump_1',
  'jump_2',
  'jump_3',
  'jump_4',
  'jump_5',
  'jump_6',
  'jump_7',
  'jump_8',
  'jump_9',
];

/** 落地恢复段跳跃帧名 */
const JUMP_LAND_FRAMES = ['jump_10', 'jump_11', 'jump_12'];

describe('跳跃动画衔接', () => {
  it('贴地预备后离地，落地切入恢复段', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    game.step(raw({ up: true }), neutralInput());
    expect(p1.action?.def.id).toBe('jump_start');
    expect(p1.grounded).toBe(true);
    expect(spriteFrameIndex(p1)).toBe(0);

    for (let i = 0; i < 6 && p1.grounded; i += 1) {
      game.step(neutralInput(), neutralInput());
    }

    expect(p1.grounded).toBe(false);
    expect(p1.pos.y).toBeGreaterThan(0);
    expect(p1.action?.def.anim?.frames).toEqual(JUMP_TAKEOFF_FRAMES);

    let landFrameIndex: number | null = null;
    for (let i = 0; i < 120; i += 1) {
      game.step(neutralInput(), neutralInput());
      if (p1.action?.def.id === 'land') {
        landFrameIndex = p1.action.frame;
        break;
      }
    }

    expect(landFrameIndex).not.toBeNull();
    expect(p1.grounded).toBe(true);
    expect(p1.action?.def.anim?.frames).toEqual(JUMP_LAND_FRAMES);
  });

  it('落地动作结束后回到自由行动', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    game.step(raw({ up: true }), neutralInput());
    for (let i = 0; i < 120; i += 1) {
      game.step(neutralInput(), neutralInput());
    }

    expect(p1.action?.def.id).toBe('idle');
  });

  it('下落速度逐帧加快', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    game.step(raw({ up: true }), neutralInput());

    /** 下坠阶段每帧的垂直位移 */
    const fallDeltas: number[] = [];
    /** 是否已离地，用于跳过贴地预备帧 */
    let airborne = false;
    let prevY = p1.pos.y;

    for (let i = 0; i < 120; i += 1) {
      game.step(neutralInput(), neutralInput());
      const delta = prevY - p1.pos.y;
      prevY = p1.pos.y;
      if (p1.pos.y > 0) {
        airborne = true;
      }
      if (p1.vel.y < 0 && p1.pos.y > 0) {
        fallDeltas.push(delta);
      }
      if (airborne && p1.grounded) {
        break;
      }
    }

    expect(fallDeltas.length).toBeGreaterThan(5);
    for (let i = 1; i < fallDeltas.length; i += 1) {
      expect(fallDeltas[i]).toBeGreaterThan(fallDeltas[i - 1]);
    }
  });

  it('空中帧随垂直速度从起跳推进到伸腿', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    game.step(raw({ up: true }), neutralInput());
    while (p1.grounded) {
      game.step(neutralInput(), neutralInput());
    }

    /** 空中段逐帧的精灵帧下标 */
    const indexes: number[] = [spriteFrameIndex(p1)];

    for (let i = 0; i < 120; i += 1) {
      game.step(neutralInput(), neutralInput());
      if (p1.grounded) {
        break;
      }
      indexes.push(spriteFrameIndex(p1));
    }

    expect(indexes[0]).toBeGreaterThanOrEqual(1);
    expect(indexes[indexes.length - 1]).toBe(JUMP_TAKEOFF_FRAMES.length - 1);
    for (let i = 1; i < indexes.length; i += 1) {
      expect(indexes[i]).toBeGreaterThanOrEqual(indexes[i - 1]);
    }
  });

  it('跳跃最高点保持约 146px', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    game.step(raw({ up: true }), neutralInput());

    /** 本次跳跃过程中到达的最大离地高度 */
    let apex = 0;
    for (let i = 0; i < 120; i += 1) {
      game.step(neutralInput(), neutralInput());
      apex = Math.max(apex, p1.pos.y);
      if (p1.grounded && i > 3) {
        break;
      }
    }

    expect(apex).toBeGreaterThan(140);
    expect(apex).toBeLessThan(152);
  });

  it('走路起跳保留水平速度', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    for (let i = 0; i < 10; i += 1) {
      game.step(raw({ right: true }), neutralInput());
    }
    const startX = p1.pos.x;

    game.step(raw({ right: true, up: true }), neutralInput());
    expect(p1.vel.x).toBeCloseTo(260, 5);

    /** 空中阶段的水平速度，应保持起跳前的走路速度 */
    let airVelX = 0;
    for (let i = 0; i < 120; i += 1) {
      game.step(raw({ right: true }), neutralInput());
      if (!p1.grounded) {
        airVelX = p1.vel.x;
      }
      if (p1.action?.def.id === 'walk_f') {
        break;
      }
    }

    expect(airVelX).toBeCloseTo(260, 5);
    expect(p1.pos.x - startX).toBeGreaterThan(120);
  });

  it('落地动作中可直接出攻击', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    game.step(raw({ up: true }), neutralInput());
    for (let i = 0; i < 120 && p1.action?.def.id !== 'land'; i += 1) {
      game.step(neutralInput(), neutralInput());
    }
    expect(p1.action?.def.id).toBe('land');
    expect(p1.grounded).toBe(true);

    game.step(raw({ lightPunch: true }), neutralInput());
    expect(p1.action?.def.id).toBe('light_1');
  });

  it('落地恢复中再次起跳仍按方向移动', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    for (let i = 0; i < 10; i += 1) {
      game.step(raw({ right: true }), neutralInput());
    }
    game.step(raw({ right: true, up: true }), neutralInput());

    for (let i = 0; i < 120 && p1.action?.def.id !== 'land'; i += 1) {
      game.step(raw({ right: true }), neutralInput());
    }
    expect(p1.action?.def.id).toBe('land');

    for (let i = 0; i < 8; i += 1) {
      game.step(raw({ right: true }), neutralInput());
    }
    game.step(raw({ right: true, up: true }), neutralInput());

    for (let i = 0; i < 10 && p1.grounded; i += 1) {
      game.step(raw({ right: true }), neutralInput());
    }

    expect(p1.grounded).toBe(false);
    expect(p1.vel.x).toBeCloseTo(260, 5);
  });

  it('落地前按跳会在落地后立即再次起跳', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    game.step(raw({ up: true }), neutralInput());

    /** 是否已经在前一次下坠末段按下跳跃 */
    let pressedEarly = false;
    /** 是否已在落地后重新离地 */
    let rejumped = false;

    for (let i = 0; i < 120; i += 1) {
      const earlyJump = !pressedEarly && p1.vel.y < -780;
      if (earlyJump) {
        pressedEarly = true;
      }
      game.step(earlyJump ? raw({ up: true }) : neutralInput(), neutralInput());
      if (pressedEarly && !p1.grounded && p1.vel.y > 0) {
        rejumped = true;
        break;
      }
    }

    expect(rejumped).toBe(true);
  });

  it('下落中按攻击立即出空中轻拳，落地转入 land', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    game.step(raw({ up: true }), neutralInput());
    while (p1.grounded || p1.vel.y > -500) {
      game.step(neutralInput(), neutralInput());
    }

    game.step(raw({ lightPunch: true }), neutralInput());
    expect(p1.action?.def.id).toBe('jump_light');
    expect(p1.grounded).toBe(false);
    expect(p1.action?.def.anim?.frames).toEqual([
      'jumpattack_0',
      'jumpattack_1',
      'jumpattack_2',
    ]);

    for (let i = 0; i < 40 && !p1.grounded; i += 1) {
      game.step(neutralInput(), neutralInput());
    }

    expect(p1.grounded).toBe(true);
    expect(p1.action?.def.id).toBe('land');
  });

  it('空中按脚键出空中轻脚', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    game.step(raw({ up: true }), neutralInput());
    while (p1.grounded || p1.pos.y < 100) {
      game.step(neutralInput(), neutralInput());
    }

    game.step(raw({ lightKick: true }), neutralInput());
    expect(p1.action?.def.id).toBe('jump_kick');
    expect(p1.grounded).toBe(false);
    expect(p1.action?.def.anim?.frames).toEqual([
      'jumpkick_0',
      'jumpkick_1',
      'jumpkick_2',
    ]);
  });
});