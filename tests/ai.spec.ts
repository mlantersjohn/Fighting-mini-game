import { describe, expect, it } from 'vitest';
import { AiController } from '../src/game/ai/aiController';
import { Game, hashState, neutralInput } from '../src/game/core/game';
import { createGameConfig } from '../src/game/data/index';

/** 创建一局默认对局 */
function createGame(): Game {
  return new Game(createGameConfig());
}

describe('单人 AI', () => {
  it('距离远时会朝对手移动并拉近距离', () => {
    const game = createGame();
    const ai = new AiController();
    /** P2 初始与 P1 的水平距离 */
    const startDistance = Math.abs(game.actors[1].pos.x - game.actors[0].pos.x);
    /** 是否出现过朝对手方向（左侧）的移动输入 */
    let movedToward = false;

    for (let i = 0; i < 90; i += 1) {
      const input = ai.update(game);
      if (input.left) {
        movedToward = true;
      }
      game.step(neutralInput(), input);
    }

    expect(movedToward).toBe(true);
    expect(Math.abs(game.actors[1].pos.x - game.actors[0].pos.x)).toBeLessThan(startDistance);
  });

  it('面对静止玩家最终能造成伤害', () => {
    const game = createGame();
    const ai = new AiController();

    for (let i = 0; i < 900 && game.actors[0].hp === game.actors[0].maxHp; i += 1) {
      game.step(neutralInput(), ai.update(game));
    }

    expect(game.actors[0].hp).toBeLessThan(game.actors[0].maxHp);
  });

  it('相同种子与相同局面下状态一致', () => {
    const gameA = createGame();
    const gameB = createGame();
    const aiA = new AiController(7);
    const aiB = new AiController(7);
    /** 两次运行 300 帧后的状态哈希 */
    let hashA = 0;
    let hashB = 0;

    for (let i = 0; i < 300; i += 1) {
      gameA.step(neutralInput(), aiA.update(gameA));
      gameB.step(neutralInput(), aiB.update(gameB));
      hashA = hashState(gameA);
      hashB = hashState(gameB);
    }

    expect(hashA).toBe(hashB);
  });
});