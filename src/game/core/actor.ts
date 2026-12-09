import { DEFAULT_MAX_HP } from './constants';
import { createInputBuffer } from './inputBuffer';
import type { Actor, Facing, PlayerId } from './types';

/**
 * 创建一个新的角色运行时对象
 * @param id 玩家索引
 * @param spawnX 初始世界 x 坐标
 * @param facing 初始朝向
 * @param maxHp 最大血量
 * @param atlasId 绑定的精灵图集 id
 * @param tint 精灵亮度系数，1 为原色
 */
export function createActor(
  id: PlayerId,
  spawnX: number,
  facing: Facing,
  maxHp: number = DEFAULT_MAX_HP,
  atlasId: string | null = null,
  tint: number = 1,
): Actor {
  return {
    id,
    facing,
    pos: { x: spawnX, y: 0 },
    vel: { x: 0, y: 0 },
    hp: maxHp,
    maxHp,
    grounded: true,
    action: null,
    hitstop: 0,
    input: createInputBuffer(),
    combo: 0,
    comboWindow: 0,
    spriteAtlasId: atlasId,
    spriteTint: tint,
    lastRawInput: {
      left: false,
      right: false,
      up: false,
      run: false,
      lightPunch: false,
      lightKick: false,
      heavyAttack: false,
      heavyKick: false,
    },
  };
}
