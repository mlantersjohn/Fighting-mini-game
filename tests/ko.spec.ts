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

/** 创建双方贴近、P2 残血的对局，便于一拳打出 KO */
function createLethalGame(): Game {
  const game = new Game(createGameConfig());
  game.actors[0].pos.x = -50;
  game.actors[1].pos.x = 50;
  game.actors[1].hp = 6;
  return game;
}

describe('KO 死亡流程', () => {
  it('致命一击后腾空、落地回弹、向后位移并保持躺地帧', () => {
    const game = createLethalGame();
    const loser = game.actors[1];
    game.step(raw({ lightPunch: true }), neutralInput());

    /** 是否观察到腾空段 */
    let airborne = false;
    /** 进入落地动作时的横向坐标 */
    let landX = Number.NaN;
    /** 进入躺地动作时的横向坐标 */
    let downX = Number.NaN;

    for (let i = 0; i < 400 && Number.isNaN(downX); i += 1) {
      game.step(neutralInput(), neutralInput());
      if (loser.action && loser.action.def.id === 'ko' && loser.pos.y > 0) {
        airborne = true;
        expect(loser.action.def.anim?.frames).toEqual(['death_0']);
      }
      if (loser.action && loser.action.def.id === 'ko_land' && Number.isNaN(landX)) {
        landX = loser.pos.x;
        expect(loser.pos.y).toBe(0);
      }
      if (loser.action && loser.action.def.id === 'ko_down') {
        downX = loser.pos.x;
      }
    }

    expect(loser.hp).toBe(0);
    expect(airborne).toBe(true);
    expect(Number.isNaN(landX)).toBe(false);
    expect(Number.isNaN(downX)).toBe(false);
    expect(downX).toBeGreaterThan(landX);
    expect(loser.action?.def.id).toBe('ko_down');
    expect(loser.action?.def.anim?.frames).toEqual(['death_1']);
    expect(loser.pos.y).toBe(0);
  });

  it('倒地后继续被攻击不会重置倒地动作', () => {
    const game = createLethalGame();
    const attacker = game.actors[0];
    const loser = game.actors[1];
    game.step(raw({ lightPunch: true }), neutralInput());
    for (let i = 0; i < 200; i += 1) {
      game.step(neutralInput(), neutralInput());
    }
    expect(loser.action?.def.id).toBe('ko_down');

    attacker.pos.x = loser.pos.x - 60;
    game.step(raw({ lightPunch: true }), neutralInput());
    for (let i = 0; i < 10; i += 1) {
      game.step(neutralInput(), neutralInput());
    }

    expect(loser.hp).toBe(0);
    expect(loser.action?.def.id).toBe('ko_down');
  });
});