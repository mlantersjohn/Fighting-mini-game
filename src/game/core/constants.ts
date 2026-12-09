import type { Box2 } from './types';

/** 逻辑帧率 */
export const FPS = 60;

/** 单个逻辑步长（毫秒） */
export const STEP_MS = 1000 / FPS;

/** 单个逻辑步长（秒） */
export const STEP_SECONDS = 1 / FPS;

/** 设计分辨率宽度 */
export const DESIGN_WIDTH = 1280;

/** 设计分辨率高度 */
export const DESIGN_HEIGHT = 720;

/** 地面渲染线的屏幕 y 坐标 */
export const GROUND_SCREEN_Y = 620;

/** 固定放大倍率，世界坐标乘该倍率映射到屏幕，角色约 308px 高 */
export const VIEW_ZOOM = 1.5;

/** 场地半宽，几乎铺满一屏，两侧仅留角色贴身余量 */
export const STAGE_HALF_WIDTH = 400;

/** 镜头允许露出场地边界外的世界宽度，场地位于一屏内时保持 0，避免露出墙外空地 */
export const CAMERA_EDGE_OVERSCAN = 0;

/** 上升阶段重力加速度，px/s² */
export const GRAVITY = 4200;

/** 下落阶段重力加速度，px/s²，大于上升重力使下落速度明显加快 */
export const FALL_GRAVITY = 6000;

/** 地面摩擦减速度，px/s² */
export const GROUND_FRICTION = 1600;

/** 格挡时按原伤害扣除的比例（向上取整），只掉少量血 */
export const BLOCK_CHIP_RATE = 0.1;

/** 默认最大血量 */
export const DEFAULT_MAX_HP = 100;

/** 默认双方初始间距 */
export const DEFAULT_SPAWN_DISTANCE = 140;

/** 默认受击框，原点为脚底中心 */
export const DEFAULT_HURTBOX: Box2 = { x: -26, y: 0, w: 52, h: 205 };

/** 角色推挤箱宽度，双方水平间距不得小于该值 */
export const PUSHBOX_WIDTH = 52;

/** 输入缓冲保留帧数 */
export const INPUT_BUFFER_FRAMES = 6;

/** 空中攻击可起手的最低离地高度，低于该高度不再触发空中招 */
export const AIR_ATTACK_MIN_HEIGHT = 80;

/** 连段保持帧数 */
export const COMBO_WINDOW_FRAMES = 60;

/** 轻拳按键沿优先级 */
export const LIGHT_PUNCH_PRESS_PRIORITY = 10;

/** 轻脚按键沿优先级 */
export const LIGHT_KICK_PRESS_PRIORITY = 20;

/** 重攻击按键沿优先级 */
export const HEAVY_ATTACK_PRESS_PRIORITY = 30;

/** 重踢按键沿优先级 */
export const HEAVY_KICK_PRESS_PRIORITY = 40;

/** 允许在取消规则中出现的标签白名单 */
export const TAG_WHITELIST: readonly string[] = [
  '*',
  'idle',
  'move',
  'jump',
  'land',
  'dash',
  'attack',
  'attack.light',
  'attack.heavy',
  'special',
  'special.projectile',
  'super',
  'hitstun',
  'blockstun',
  'knockdown',
  'ko',
];
