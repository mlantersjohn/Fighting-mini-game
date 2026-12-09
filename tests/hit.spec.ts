import { describe, expect, it } from 'vitest';
import { Game, neutralInput } from '../src/game/core/game';
import { createGameConfig } from '../src/game/data/index';
import { createActor } from '../src/game/core/actor';
import { startAction } from '../src/game/core/actionRunner';
import { resolveHits } from '../src/game/core/hitResolver';
import type { ActionDef, ActionId, RawInput } from '../src/game/core/types';

/**
 * 构造带部分按键的原始输入
 * @param partial 需要按下的按键
 */
function raw(partial: Partial<RawInput>): RawInput {
  return { ...neutralInput(), ...partial };
}

/** 创建双方贴近的对局，便于攻击框接触 */
function createCloseGame(): Game {
  const game = new Game(createGameConfig());
  game.actors[0].pos.x = -50;
  game.actors[1].pos.x = 50;
  return game;
}

describe('判定系统', () => {
  it('轻拳命中：扣血、强切受击动作、设置顿帧与接触结果', () => {
    const game = createCloseGame();
    game.step(raw({ lightPunch: true }), neutralInput());
    for (let i = 0; i < 4; i += 1) {
      game.step(neutralInput(), neutralInput());
    }

    const attacker = game.actors[0];
    const defender = game.actors[1];

    expect(defender.hp).toBe(94);
    expect(defender.action?.def.id).toBe('hit_light');
    expect(defender.hitstop).toBe(1);
    expect(attacker.hitstop).toBe(1);
    expect(attacker.action?.lastHitZone).toBe('hit');
  });

  it('轻脚命中：K 触发 light_kick 并扣血', () => {
    const game = createCloseGame();
    game.step(raw({ lightKick: true }), neutralInput());
    expect(game.actors[0].action?.def.id).toBe('light_kick');

    for (let i = 0; i < 4; i += 1) {
      game.step(neutralInput(), neutralInput());
    }

    expect(game.actors[1].hp).toBe(92);
    expect(game.actors[1].action?.def.id).toBe('hit_light');
  });

  it('命中产生表现层事件，携带命中点与伤害，取走后清空', () => {
    const game = createCloseGame();
    game.step(raw({ lightPunch: true }), neutralInput());
    for (let i = 0; i < 4; i += 1) {
      game.step(neutralInput(), neutralInput());
    }

    const events = game.takeHitEvents();
    expect(events.length).toBe(1);
    expect(events[0].zone).toBe('hit');
    expect(events[0].damage).toBe(6);
    expect(events[0].point.x).toBeGreaterThan(20);
    expect(events[0].point.y).toBeGreaterThan(130);
    expect(game.takeHitEvents()).toEqual([]);
  });

  it('格挡产生 block 事件，伤害为削减值', () => {
    const game = createCloseGame();
    game.step(raw({ lightPunch: true }), raw({ right: true }));
    for (let i = 0; i < 4; i += 1) {
      game.step(neutralInput(), raw({ right: true }));
    }

    const events = game.takeHitEvents();
    expect(events.length).toBe(1);
    expect(events[0].zone).toBe('block');
    expect(events[0].damage).toBe(1);
  });

  it('同一 HitDef 在单次挥击中只结算一次', () => {
    const game = createCloseGame();
    game.step(raw({ lightPunch: true }), neutralInput());
    for (let i = 0; i < 40; i += 1) {
      game.step(neutralInput(), neutralInput());
    }
    expect(game.actors[1].hp).toBe(94);
  });

  it('按住后方向时进入格挡硬直并只掉少量血', () => {
    const game = createCloseGame();
    game.step(raw({ lightPunch: true }), raw({ right: true }));
    for (let i = 0; i < 4; i += 1) {
      game.step(neutralInput(), raw({ right: true }));
    }

    expect(game.actors[1].hp).toBe(99);
    expect(game.actors[1].action?.def.id).toBe('block_light');
    expect(game.actors[1].action?.def.anim?.frames).toEqual(['block_0']);
    expect(game.actors[1].action?.def.guard).toBe(true);
    expect(game.actors[0].action?.lastHitZone).toBe('block');
  });

  it('角色在左侧时按住左方向同样能格挡并只掉少量血', () => {
    const game = new Game(createGameConfig());
    game.actors[0].pos.x = 50;
    game.actors[1].pos.x = -50;
    game.step(raw({ lightPunch: true }), raw({ left: true }));
    for (let i = 0; i < 4; i += 1) {
      game.step(neutralInput(), raw({ left: true }));
    }

    expect(game.actors[1].hp).toBe(99);
    expect(game.actors[1].action?.def.id).toBe('block_light');
    expect(game.actors[0].action?.lastHitZone).toBe('block');
  });

  it('按住后方向时，对手只是出招也会立即进入格挡姿态且不能移动', () => {
    const game = new Game(createGameConfig());
    game.actors[0].pos.x = -300;
    game.actors[1].pos.x = 300;
    game.step(raw({ lightPunch: true }), raw({ right: true }));

    expect(game.actors[1].action?.def.id).toBe('guard');
    expect(game.actors[1].action?.def.anim?.frames).toEqual(['block_0']);
    expect(game.actors[1].action?.def.guard).toBe(true);

    /** 格挡触发时的横向坐标 */
    const guardX = game.actors[1].pos.x;
    for (let i = 0; i < 5; i += 1) {
      game.step(neutralInput(), raw({ right: true }));
    }
    expect(game.actors[1].action?.def.id).toBe('guard');
    expect(game.actors[1].pos.x).toBe(guardX);

    for (let i = 0; i < 15; i += 1) {
      game.step(neutralInput(), raw({ right: true }));
    }

    expect(game.actors[1].action?.def.id).toBe('walk_b');
  });

  it('命中时攻击方自身后退，重招比轻招退得更远', () => {
    /**
     * 在贴面对局中出招并测量攻击方后退距离
     * @param useHeavy 是否使用重攻击
     */
    const retreatOf = (useHeavy: boolean): number => {
      const game = createCloseGame();
      const p1 = game.actors[0];
      game.actors[0].pos.x = -30;
      game.actors[1].pos.x = 30;
      const startX = p1.pos.x;

      game.step(raw(useHeavy ? { heavyAttack: true } : { lightPunch: true }), neutralInput());
      for (let i = 0; i < 30; i += 1) {
        game.step(neutralInput(), neutralInput());
      }

      expect(game.actors[1].hp).toBe(useHeavy ? 86 : 94);
      return startX - p1.pos.x;
    };

    const light = retreatOf(false);
    const heavy = retreatOf(true);

    expect(light).toBeGreaterThan(2);
    expect(heavy).toBeGreaterThan(light);
  });

  it('无敌帧内不产生命中，也不标记 hitDone', () => {
    const actions = createGameConfig().actions;
    const dodge: ActionDef = {
      id: 'dodge',
      frames: 10,
      tags: ['special'],
      segments: [
        { from: 0, to: 10, cancel: { tags: [] }, invuln: true },
      ],
    };
    const actionMap = new Map<ActionId, ActionDef>();
    for (const action of actions) {
      actionMap.set(action.id, action);
    }
    actionMap.set(dodge.id, dodge);

    const lookup = (id: ActionId): ActionDef => {
      const def = actionMap.get(id);
      if (!def) {
        throw new Error(`测试动作缺失: ${id}`);
      }
      return def;
    };

    const attacker = createActor(0, -50, 1);
    const defender = createActor(1, 50, -1);
    startAction(attacker, lookup('light_1'), 0, false);
    startAction(defender, dodge, 0, false);
    if (attacker.action) {
      attacker.action.frame = 4;
    }

    resolveHits([attacker, defender], lookup, 0, []);

    expect(defender.hp).toBe(100);
    expect(defender.action?.def.id).toBe('dodge');
    expect(attacker.action?.hitDone.size).toBe(0);
  });
});
