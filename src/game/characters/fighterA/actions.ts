import type { ActionDef } from '../../core/types';

/** 待机动作，循环播放，任何输入均可取消 */
export const idle: ActionDef = {
  id: 'idle',
  frames: 60,
  tags: ['idle'],
  loop: true,
  guard: true,
  airOk: true,
  segments: [
    { from: 0, to: 60, cancel: { tags: ['*'] } },
  ],
  anim: {
    frames: [
      'idle_0',
      'idle_1',
      'idle_2',
      'idle_3',
      'idle_4',
      'idle_5',
      'idle_6',
      'idle_7',
    ],
    fps: 10,
  },
};

/** 走路循环的图集帧名，按播放顺序 */
const walkFrames: string[] = Array.from({ length: 25 }, (_, index) => `walk_${index}`);

/** 后退复用走路循环，反向播放 */
const walkBackFrames: string[] = [...walkFrames].reverse();

/** 跑步循环的图集帧名，按播放顺序 */
const runFrames: string[] = Array.from({ length: 17 }, (_, index) => `run_${index}`);

/** 攻击动作的图集帧名，按起手到出拳排列 */
const attackFrames: string[] = [
  'attack_0',
  'attack_1',
  'attack_2',
  'attack_3',
  'attack_4',
  'attack_5',
];

/** 前走动作，循环播放，段内速度沿朝向向前 */
export const walk_f: ActionDef = {
  id: 'walk_f',
  frames: 50,
  tags: ['move'],
  loop: true,
  guard: true,
  airOk: false,
  segments: [
    {
      from: 0,
      to: 50,
      cancel: { tags: ['*'] },
      vel: { vx: 260 },
    },
  ],
  anim: { frames: walkFrames, fps: 30 },
};

/** 后走动作，循环播放，段内速度沿朝向向后 */
export const walk_b: ActionDef = {
  id: 'walk_b',
  frames: 50,
  tags: ['move'],
  loop: true,
  guard: true,
  airOk: false,
  segments: [
    {
      from: 0,
      to: 50,
      cancel: { tags: ['*'] },
      vel: { vx: -200 },
    },
  ],
  anim: { frames: walkBackFrames, fps: 30 },
};

/** 跑步动作，按住疾跑键朝前移动时循环播放 */
export const run: ActionDef = {
  id: 'run',
  frames: 34,
  tags: ['move'],
  loop: true,
  guard: false,
  airOk: false,
  segments: [
    {
      from: 0,
      to: 34,
      cancel: { tags: ['*'] },
      vel: { vx: 640 },
    },
  ],
  anim: { frames: runFrames, fps: 30 },
};

/** 跳跃动作的图集帧名，0 号为地面预备帧、1~9 为空中段、10~12 为落地恢复段 */
const jumpFrames: string[] = Array.from({ length: 13 }, (_, index) => `jump_${index}`);

/** 起跳段帧：地面预备帧 + 空中段，空中段由垂直速度选帧 */
const jumpTakeoffFrames: string[] = jumpFrames.slice(0, 10);

/** 落地恢复段帧 */
const jumpLandFrames: string[] = jumpFrames.slice(10);

/** 空中轻拳的图集帧名：收腿、出拳、伸展 */
const jumpAttackFrames: string[] = Array.from({ length: 3 }, (_, index) => `jumpattack_${index}`);

/** 空中轻脚的图集帧名：收腿、屈膝、蹬腿 */
const jumpKickFrames: string[] = Array.from({ length: 3 }, (_, index) => `jumpkick_${index}`);

/** 跳跃动作，贴地预备 3 帧后离地，空中按垂直速度选帧，落地切入 land；离地后可被攻击取消出空中招 */
export const jump_start: ActionDef = {
  id: 'jump_start',
  frames: 75,
  tags: ['jump'],
  airOk: false,
  endsOnLand: true,
  onLand: 'land',
  jumpVelocity: 1140,
  prejumpFrames: 3,
  segments: [
    { from: 0, to: 3, cancel: { tags: [] } },
    { from: 3, to: 75, cancel: { tags: ['attack'] } },
  ],
  anim: { frames: jumpTakeoffFrames },
};

/** 落地缓冲动作，播放跳跃资产的恢复段，可被攻击或跳跃直接取消 */
export const land: ActionDef = {
  id: 'land',
  frames: 8,
  tags: ['land'],
  segments: [
    { from: 0, to: 8, cancel: { tags: ['attack', 'jump'] } },
  ],
  anim: {
    frames: jumpLandFrames,
    fps: 30,
  },
};

/** 空中轻拳，出拳后保持末帧直到落地并转入 land；绘制上移与跳跃滞空姿势对齐 */
export const jump_light: ActionDef = {
  id: 'jump_light',
  frames: 75,
  tags: ['attack', 'attack.light'],
  airOk: true,
  endsOnLand: true,
  onLand: 'land',
  animOffsetY: 54,
  segments: [
    { from: 0, to: 4, cancel: { tags: [] } },
    {
      from: 4,
      to: 8,
      cancel: { tags: [] },
      hits: [
        {
          id: 'ja1',
          from: 4,
          to: 8,
          box: { x: 45, y: 95, w: 45, h: 80 },
          damage: 7,
          hitstun: 'hit_light',
          blockstun: 'block_light',
          hitstop: [1, 1],
          pushback: 200,
          selfPushback: 80,
          priority: 1,
        },
      ],
    },
    { from: 8, to: 75, cancel: { tags: [] } },
  ],
  anim: { frames: jumpAttackFrames, fps: 30 },
};

/** 空中轻脚，蹬腿后保持末帧直到落地并转入 land；绘制上移与跳跃滞空姿势对齐 */
export const jump_kick: ActionDef = {
  id: 'jump_kick',
  frames: 75,
  tags: ['attack', 'attack.light'],
  airOk: true,
  endsOnLand: true,
  onLand: 'land',
  animOffsetY: 54,
  segments: [
    { from: 0, to: 4, cancel: { tags: [] } },
    {
      from: 4,
      to: 8,
      cancel: { tags: [] },
      hits: [
        {
          id: 'jk1',
          from: 4,
          to: 8,
          box: { x: 60, y: 60, w: 70, h: 60 },
          damage: 9,
          hitstun: 'hit_light',
          blockstun: 'block_light',
          hitstop: [1, 1],
          selfPushback: 90,
          pushback: 220,
          priority: 1,
        },
      ],
    },
    { from: 8, to: 75, cancel: { tags: [] } },
  ],
  anim: { frames: jumpKickFrames, fps: 30 },
};

/** 踢击动作的图集帧名，起势与完全伸展两帧 */
const kickFrames: string[] = ['kick_0', 'kick_1'];

/** 重攻击的图集帧名，依次为收拳、蓄力、出拳、收招 */
const heavyAttackFrames: string[] = Array.from({ length: 4 }, (_, index) => `heavyattack_${index}`);

/** 重踢的图集帧名，依次为起势、提膝、高抬、蹬出 */
const heavyKickFrames: string[] = Array.from({ length: 4 }, (_, index) => `heavykick_${index}`);

/** 空中重踢的图集帧名，仅一帧飞踢姿势 */
const heavyJumpKickFrames: string[] = ['heavyjumpkick_0'];

/** 轻拳，4 帧起手、3 帧活跃、5 帧收招 */
export const light_1: ActionDef = {
  id: 'light_1',
  frames: 12,
  tags: ['attack', 'attack.light'],
  segments: [
    { from: 0, to: 4, cancel: { tags: [] } },
    {
      from: 4,
      to: 7,
      cancel: { tags: ['attack.heavy', 'special'] },
      hits: [
        {
          id: 'h1',
          from: 4,
          to: 7,
          box: { x: 50, y: 140, w: 75, h: 36 },
          damage: 6,
          hitstun: 'hit_light',
          blockstun: 'block_light',
          selfPushback: 150,
          hitstop: [1, 1],
          pushback: 220,
          priority: 1,
        },
      ],
    },
    { from: 7, to: 12, cancel: { tags: ['special'] } },
  ],
  anim: { frames: attackFrames, fps: 60 },
};

/** 轻脚，4 帧起手、4 帧活跃、4 帧收招 */
export const light_kick: ActionDef = {
  id: 'light_kick',
  frames: 12,
  tags: ['attack', 'attack.light'],
  segments: [
    { from: 0, to: 4, cancel: { tags: [] } },
    {
      from: 4,
      to: 8,
      cancel: { tags: ['special'] },
      hits: [
        {
          id: 'k1',
          from: 4,
          to: 8,
          box: { x: 58, y: 32, w: 60, h: 66 },
          damage: 8,
          hitstun: 'hit_light',
          selfPushback: 160,
          blockstun: 'block_light',
          hitstop: [1, 1],
          pushback: 240,
          priority: 1,
        },
      ],
    },
    { from: 8, to: 12, cancel: { tags: ['special'] } },
  ],
  anim: { frames: kickFrames, fps: 15 },
};

/** 重攻击（近身肘击），节奏与轻拳一致：4 帧起手、3 帧活跃、5 帧收招 */
export const heavy_1: ActionDef = {
  id: 'heavy_1',
  frames: 12,
  tags: ['attack', 'attack.heavy'],
  segments: [
    { from: 0, to: 4, cancel: { tags: [] } },
    {
      from: 4,
      to: 7,
      cancel: { tags: ['special'] },
      hits: [
        {
          id: 'ha1',
          from: 4,
          to: 7,
          box: { x: 18, y: 128, w: 52, h: 54 },
          damage: 14,
          selfPushback: 260,
          hitstun: 'hit_heavy',
          blockstun: 'block_heavy',
          hitstop: [1, 1],
          pushback: 340,
          priority: 2,
        },
      ],
    },
    { from: 7, to: 12, cancel: { tags: [] } },
  ],
  anim: { frames: heavyAttackFrames, fps: 30 },
};

/** 地面重踢，节奏与轻脚一致：4 帧起手、4 帧活跃、4 帧收招 */
export const heavy_kick: ActionDef = {
  id: 'heavy_kick',
  frames: 12,
  tags: ['attack', 'attack.heavy'],
  segments: [
    { from: 0, to: 4, cancel: { tags: [] } },
    {
      from: 4,
      to: 8,
      cancel: { tags: ['special'] },
      hits: [
        {
          id: 'hk1',
          from: 4,
          to: 8,
          box: { x: 44, y: 82, w: 100, h: 62 },
          selfPushback: 280,
          damage: 16,
          hitstun: 'hit_heavy',
          blockstun: 'block_heavy',
          hitstop: [1, 1],
          pushback: 360,
          priority: 2,
        },
      ],
    },
    { from: 8, to: 12, cancel: { tags: [] } },
  ],
  anim: { frames: heavyKickFrames, fps: 30 },
};

/** 空中重踢，触发后前冲固定距离再下落，冲完前沿朝向匀速位移并悬停；单帧飞踢姿势绘制上移对齐滞空基准 */
export const heavy_jump_kick: ActionDef = {
  id: 'heavy_jump_kick',
  frames: 75,
  tags: ['attack', 'attack.heavy'],
  airOk: true,
  endsOnLand: true,
  onLand: 'land',
  animOffsetY: 20,
  dash: { distance: 200, speed: 800 },
  segments: [
    {
      from: 0,
      to: 75,
      cancel: { tags: [] },
      hits: [
        {
          id: 'hjk1',
          from: 4,
          to: 75,
          selfPushback: 240,
          box: { x: 12, y: 62, w: 56, h: 66 },
          damage: 16,
          hitstun: 'hit_heavy',
          blockstun: 'block_heavy',
          hitstop: [1, 1],
          pushback: 700,
          blockPushback: 320,
          priority: 2,
        },
      ],
    },
  ],
  anim: { frames: heavyJumpKickFrames },
};

/** 受击反应帧，单帧保持 */
const injuredFrames: string[] = ['injured_0'];

/** 格挡反应帧，单帧保持 */
const blockFrames: string[] = ['block_0'];

/** 后退格挡：按住后方向且对手处于攻击动作时原地保持格挡姿态，不允许移动 */
export const guard: ActionDef = {
  id: 'guard',
  frames: 10,
  tags: ['move'],
  loop: true,
  guard: true,
  segments: [
    {
      from: 0,
      to: 10,
      cancel: { tags: ['*'] },
      vel: { vx: 0 },
    },
  ],
  anim: { frames: blockFrames },
};

/** 死亡腾空帧，倒地落地前保持这一帧 */
const deathAirFrames: string[] = ['death_0'];

/** 死亡落地帧，落地、回弹与后移期间始终保持这一帧 */
const deathLandFrames: string[] = ['death_1'];

/** 轻攻击受击硬直，所有段不可取消 */
export const hit_light: ActionDef = {
  id: 'hit_light',
  frames: 14,
  tags: ['hitstun'],
  segments: [
    { from: 0, to: 14, cancel: { tags: [] } },
  ],
  anim: { frames: injuredFrames },
};

/** 重攻击受击硬直，所有段不可取消 */
export const hit_heavy: ActionDef = {
  id: 'hit_heavy',
  frames: 22,
  tags: ['hitstun'],
  segments: [
    { from: 0, to: 22, cancel: { tags: [] } },
  ],
  anim: { frames: injuredFrames },
};

/** 轻攻击格挡硬直，可继续格挡后续攻击，所有段不可取消 */
export const block_light: ActionDef = {
  id: 'block_light',
  frames: 10,
  tags: ['blockstun'],
  guard: true,
  segments: [
    { from: 0, to: 10, cancel: { tags: [] } },
  ],
  anim: { frames: blockFrames },
};

/** 重攻击格挡硬直，可继续格挡后续攻击，所有段不可取消 */
export const block_heavy: ActionDef = {
  id: 'block_heavy',
  frames: 14,
  tags: ['blockstun'],
  guard: true,
  segments: [
    { from: 0, to: 14, cancel: { tags: [] } },
  ],
  anim: { frames: blockFrames },
};

/** KO 起手：必定腾空后仰，保持腾空帧直到落地并切到落地回弹动作 */
export const ko: ActionDef = {
  id: 'ko',
  frames: 90,
  tags: ['ko'],
  endsOnLand: true,
  onLand: 'ko_land',
  jumpVelocity: 1000,
  segments: [
    { from: 0, to: 90, cancel: { tags: [] } },
  ],
  anim: { frames: deathAirFrames },
};

/** KO 落地：先保持落地帧，再小回弹并向后位移，重新落地后切到躺地动作 */
export const ko_land: ActionDef = {
  id: 'ko_land',
  frames: 60,
  tags: ['ko'],
  endsOnLand: true,
  onLand: 'ko_down',
  segments: [
    { from: 0, to: 10, cancel: { tags: [] }, vel: { vx: 0 } },
    { from: 10, to: 20, cancel: { tags: [] }, vel: { vx: -100, vy: 240 } },
    { from: 20, to: 60, cancel: { tags: [] }, vel: { vx: -100 } },
  ],
  anim: { frames: deathLandFrames },
};

/** KO 躺地：循环保持落地帧，不再移动 */
export const ko_down: ActionDef = {
  id: 'ko_down',
  frames: 30,
  tags: ['ko'],
  loop: true,
  segments: [
    { from: 0, to: 30, cancel: { tags: [] }, vel: { vx: 0 } },
  ],
  anim: { frames: deathLandFrames },
};

/** 首版角色的全部动作定义 */
export const fighterAActions: ActionDef[] = [
  idle,
  walk_f,
  walk_b,
  run,
  jump_start,
  land,
  jump_light,
  jump_kick,
  light_1,
  light_kick,
  heavy_1,
  heavy_kick,
  heavy_jump_kick,
  hit_light,
  hit_heavy,
  block_light,
  block_heavy,
  guard,
  ko,
  ko_land,
  ko_down,
];
