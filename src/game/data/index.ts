import type { CharacterSetup, GameConfig, MoveMapping } from '../core/types';
import { fighterAActions } from '../characters/fighterA/actions';
import { fighterBActions } from '../characters/fighterB';
import { validateActions } from './validate';

/** 首版统一的按键动作映射 */
const PLAYER_MOVES: MoveMapping = {
  idle: 'idle',
  walkForward: 'walk_f',
  walkBackward: 'walk_b',
  guard: 'guard',
  runForward: 'run',
  jump: 'jump_start',
  lightPunch: 'light_1',
  airLightPunch: 'jump_light',
  lightKick: 'light_kick',
  airLightKick: 'jump_kick',
  heavyAttack: 'heavy_1',
  heavyKick: 'heavy_kick',
  airHeavyKick: 'heavy_jump_kick',
};

/** 构造双角色配置 */
export function createCharacters(): [CharacterSetup, CharacterSetup] {
  return [
    {
      name: 'fighterA',
      atlasId: 'fighterA',
      moves: PLAYER_MOVES,
    },
    {
      name: 'fighterB',
      atlasId: 'fighterA',
      tint: 0.55,
      moves: PLAYER_MOVES,
    },
  ];
}

/**
 * 构造默认游戏配置，启动前执行动作语义校验
 * @returns 可直接交给 Game 的配置
 */
export function createGameConfig(): GameConfig {
  const issues = validateActions(fighterAActions);
  if (issues.length > 0) {
    throw new Error(`动作数据校验失败:\n${issues.join('\n')}`);
  }

  return {
    actions: fighterAActions,
    characters: createCharacters(),
  };
}

export { fighterAActions, fighterBActions };
