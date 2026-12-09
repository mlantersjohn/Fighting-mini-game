import { describe, expect, it } from 'vitest';
import { Game, neutralInput } from '../src/game/core/game';
import { createGameConfig } from '../src/game/data/index';
import { AIR_ATTACK_MIN_HEIGHT } from '../src/game/core/constants';
import { startAction } from '../src/game/core/actionRunner';
import type { ActionDef, RawInput } from '../src/game/core/types';

/**
 * 构造带部分按键的原始输入
 * @param partial 需要按下的按键
 */
function raw(partial: Partial<RawInput>): RawInput {
  return { ...neutralInput(), ...partial };
}

/**
 * 创建 P1 已在空中出重踢、P2 站在近处的对局
 */
function createAirKickGame(): Game {
  const game = new Game(createGameConfig());
  const attacker = game.actors[0];
  const kick = game.getActions().find((action: ActionDef) => action.id === 'heavy_jump_kick');
  if (!kick) {
    throw new Error('缺少 heavy_jump_kick');
  }
  attacker.pos.x = -80;
  game.actors[1].pos.x = 60;
  startAction(attacker, kick, 0, false);
  attacker.pos.y = 120;
  attacker.grounded = false;
  attacker.vel.y = 0;
  return game;
}

/** 创建双方贴近的对局，便于近身重攻击命中 */
function createCloseGame(): Game {
  const game = new Game(createGameConfig());
  game.actors[0].pos.x = -30;
  game.actors[1].pos.x = 30;
  return game;
}

describe('重攻击与重踢', () => {
  it('地面 U 触发重攻击，出拳帧命中扣 14 血', () => {
    const game = createCloseGame();
    game.step(raw({ heavyAttack: true }), neutralInput());
    const p1 = game.actors[0];

    expect(p1.action?.def.id).toBe('heavy_1');
    expect(p1.action?.def.anim?.frames).toEqual([
      'heavyattack_0',
      'heavyattack_1',
      'heavyattack_2',
      'heavyattack_3',
    ]);

    for (let i = 0; i < 20 && game.actors[1].hp === 100; i += 1) {
      game.step(neutralInput(), neutralInput());
    }

    expect(game.actors[1].hp).toBe(86);
    expect(game.actors[1].action?.def.id).toBe('hit_heavy');
  });

  it('地面 I 触发重踢，蹬出帧命中扣 16 血', () => {
    const game = createCloseGame();
    game.step(raw({ heavyKick: true }), neutralInput());
    const p1 = game.actors[0];

    expect(p1.action?.def.id).toBe('heavy_kick');
    expect(p1.action?.def.anim?.frames).toEqual([
      'heavykick_0',
      'heavykick_1',
      'heavykick_2',
      'heavykick_3',
    ]);

    for (let i = 0; i < 20 && game.actors[1].hp === 100; i += 1) {
      game.step(neutralInput(), neutralInput());
    }

    expect(game.actors[1].hp).toBe(84);
    expect(game.actors[1].action?.def.id).toBe('hit_heavy');
  });

  it('空中重踢命中把站立对手击退一大段距离', () => {
    const game = createAirKickGame();
    const defender = game.actors[1];
    const startX = defender.pos.x;

    for (let i = 0; i < 60; i += 1) {
      game.step(neutralInput(), neutralInput());
    }

    expect(defender.hp).toBe(84);
    expect(defender.pos.x - startX).toBeGreaterThan(100);
  });

  it('空中重踢被格挡时只退一小段', () => {
    const game = createAirKickGame();
    const defender = game.actors[1];
    /** 进入格挡硬直瞬间的横向坐标 */
    let blockX = Number.NaN;

    for (let i = 0; i < 6; i += 1) {
      game.step(neutralInput(), raw({ right: true }));
      if (Number.isNaN(blockX) && defender.action?.def.id === 'block_heavy') {
        blockX = defender.pos.x;
      }
    }
    for (let i = 0; i < 60; i += 1) {
      game.step(neutralInput(), neutralInput());
    }

    expect(defender.hp).toBe(98);
    expect(Number.isNaN(blockX)).toBe(false);
    expect(defender.pos.x - blockX).toBeLessThan(60);
  });

  it('空中 I 触发空中重踢，前冲固定距离直到落地后转 land', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];
    p1.pos.x = -300;
    game.actors[1].pos.x = 340;

    game.step(raw({ up: true }), neutralInput());
    while (p1.grounded || p1.pos.y < 100) {
      game.step(neutralInput(), neutralInput());
    }

    const startX = p1.pos.x;
    game.step(raw({ heavyKick: true }), neutralInput());
    expect(p1.action?.def.id).toBe('heavy_jump_kick');
    expect(p1.grounded).toBe(false);
    expect(p1.action?.def.anim?.frames).toEqual(['heavyjumpkick_0']);

    let landed = false;
    for (let i = 0; i < 120; i += 1) {
      game.step(neutralInput(), neutralInput());
      if (p1.grounded) {
        landed = true;
        break;
      }
    }

    expect(landed).toBe(true);
    expect(p1.pos.x - startX).toBeCloseTo(200, 5);
    expect(p1.action?.def.id).toBe('land');
  });

  it('空中重踢位移固定 200px，与触发高度无关', () => {
    /**
     * 起跳到指定下落高度后按 I，返回前冲结束后的水平位移
     * @param maxY 触发前允许的最高离地高度
     */
    const dashFromHeight = (maxY: number): number => {
      const game = new Game(createGameConfig());
      const p1 = game.actors[0];
      p1.pos.x = -300;
      game.actors[1].pos.x = 340;

      game.step(raw({ up: true }), neutralInput());
      while (p1.grounded || p1.vel.y >= 0 || p1.pos.y >= maxY) {
        game.step(neutralInput(), neutralInput());
      }

      const startX = p1.pos.x;
      game.step(raw({ heavyKick: true }), neutralInput());
      expect(p1.action?.def.id).toBe('heavy_jump_kick');

      for (let i = 0; i < 25; i += 1) {
        game.step(neutralInput(), neutralInput());
      }
      return p1.pos.x - startX;
    };

    expect(dashFromHeight(200)).toBeCloseTo(200, 5);
    expect(dashFromHeight(110)).toBeCloseTo(200, 5);
  });

  it('低于最低离地高度时无法触发空中攻击', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    game.step(raw({ up: true }), neutralInput());
    while (p1.grounded || p1.vel.y >= 0 || p1.pos.y >= AIR_ATTACK_MIN_HEIGHT) {
      game.step(neutralInput(), neutralInput());
    }

    expect(p1.pos.y).toBeLessThan(AIR_ATTACK_MIN_HEIGHT);
    game.step(raw({ heavyKick: true }), neutralInput());
    expect(p1.action?.def.id).toBe('jump_start');
  });

  it('空中按 U 不会立即出地面重攻击', () => {
    const game = new Game(createGameConfig());
    const p1 = game.actors[0];

    game.step(raw({ up: true }), neutralInput());
    while (p1.grounded) {
      game.step(neutralInput(), neutralInput());
    }

    game.step(raw({ heavyAttack: true }), neutralInput());
    expect(p1.grounded).toBe(false);
    expect(p1.action?.def.id).toBe('jump_start');
  });
});