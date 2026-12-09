import { describe, expect, it } from 'vitest';
import { Game } from '../src/game/core/game';
import { createCharacters, createGameConfig } from '../src/game/data/index';

describe('双角色配置', () => {
  it('P2 复用 P1 的人物图集并自动套深色', () => {
    const [p1, p2] = createCharacters();
    expect(p2.atlasId).toBe(p1.atlasId);
    expect(p2.tint).toBeLessThan(1);
  });

  it('深色系数传到角色运行时状态', () => {
    const game = new Game(createGameConfig());
    expect(game.actors[0].spriteTint).toBe(1);
    expect(game.actors[1].spriteTint).toBeLessThan(1);
    expect(game.actors[1].spriteAtlasId).toBe(game.actors[0].spriteAtlasId);
  });
});