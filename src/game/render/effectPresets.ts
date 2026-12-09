import type { EffectPreset, EmitterDef, Rgb } from './particleSystem';

/** 高亮核心色 */
const WHITE: Rgb = { r: 255, g: 250, b: 232 };
/** 轻击主色 */
const AMBER: Rgb = { r: 255, g: 190, b: 74 };
/** 重击主色 */
const ORANGE: Rgb = { r: 255, g: 108, b: 36 };
/** 重击收尾色 */
const DEEP_ORANGE: Rgb = { r: 196, g: 48, b: 16 };
/** 格挡主色 */
const CYAN: Rgb = { r: 96, g: 190, b: 255 };
/** 格挡收尾色 */
const DEEP_BLUE: Rgb = { r: 40, g: 110, b: 220 };

/**
 * 构造发射器，缺省使用点发射、零速度的白色光点
 * @param overrides 需要覆盖的模块参数
 */
function burst(overrides: Partial<EmitterDef>): EmitterDef {
  return {
    count: [1, 1],
    shape: { kind: 'point' },
    speed: [0, 0],
    angle: [0, Math.PI * 2],
    life: [0.16, 0.2],
    gravity: 0,
    drag: 0,
    size: [16, 4],
    sizeJitter: [0.85, 1.15],
    rotation: [0, 0],
    spin: [0, 0],
    spikes: 4,
    aspect: 1,
    span: 2,
    color: [WHITE, AMBER],
    alpha: [0.95, 0],
    render: 'glow',
    ...overrides,
  };
}

/** 轻击命中：柔光底 + 四芒星 + 双层放射线 + 余烬 + 锐利冲击环 */
export const hitLightPreset: EffectPreset = {
  emitters: [
    burst({
      size: [18, 26],
      life: [0.12, 0.15],
      alpha: [0.5, 0],
      color: [AMBER, AMBER],
    }),
    burst({
      render: 'star',
      size: [38, 46],
      life: [0.14, 0.18],
      alpha: [1, 0],
      sizeJitter: [0.92, 1.04],
      rotation: [0, Math.PI * 2],
      spin: [-3, 3],
      spikes: 4,
      color: [AMBER, ORANGE],
    }),
    burst({
      count: [8, 10],
      shape: { kind: 'disc', radius: 7 },
      speed: [480, 700],
      life: [0.09, 0.14],
      drag: 3,
      size: [40, 10],
      sizeJitter: [0.8, 1.2],
      color: [AMBER, ORANGE],
      alpha: [0.85, 0],
      render: 'streak',
    }),
    burst({
      count: [6, 8],
      speed: [90, 230],
      life: [0.18, 0.32],
      gravity: -900,
      drag: 1.4,
      size: [7, 1.5],
      color: [AMBER, DEEP_ORANGE],
    }),
    burst({
      size: [16, 56],
      life: [0.18, 0.22],
      alpha: [0.85, 0],
      color: [AMBER, ORANGE],
      render: 'ring',
    }),
  ],
};

/** 重击命中：大星芒 + 交错副星 + 高速放射 + 碎片 + 余烬 + 大冲击环 */
export const hitHeavyPreset: EffectPreset = {
  emitters: [
    burst({
      size: [26, 36],
      life: [0.15, 0.18],
      alpha: [0.55, 0],
      color: [ORANGE, ORANGE],
    }),
    burst({
      render: 'star',
      size: [48, 60],
      life: [0.16, 0.2],
      alpha: [1, 0],
      sizeJitter: [0.95, 1.05],
      rotation: [0, Math.PI * 2],
      spin: [-3.5, 3.5],
      spikes: 5,
      color: [ORANGE, DEEP_ORANGE],
    }),
    burst({
      render: 'star',
      size: [28, 34],
      life: [0.12, 0.16],
      alpha: [0.85, 0],
      sizeJitter: [0.9, 1.1],
      rotation: [0, Math.PI * 2],
      spin: [3, -3],
      spikes: 4,
      color: [AMBER, ORANGE],
    }),
    burst({
      count: [11, 13],
      shape: { kind: 'disc', radius: 9 },
      speed: [520, 840],
      life: [0.1, 0.17],
      drag: 3,
      size: [48, 12],
      sizeJitter: [0.8, 1.2],
      color: [AMBER, ORANGE],
      alpha: [0.9, 0],
      render: 'streak',
    }),
    burst({
      count: [8, 10],
      speed: [140, 320],
      life: [0.22, 0.38],
      gravity: -1100,
      drag: 1.2,
      size: [14, 3],
      color: [ORANGE, DEEP_ORANGE],
      render: 'shard',
    }),
    burst({
      count: [5, 7],
      speed: [70, 180],
      life: [0.2, 0.34],
      gravity: -700,
      drag: 1.5,
      size: [8, 1.5],
      color: [AMBER, DEEP_ORANGE],
    }),
    burst({
      size: [20, 96],
      life: [0.22, 0.27],
      alpha: [0.9, 0],
      color: [AMBER, ORANGE],
      render: 'ring',
    }),
  ],
};

/** 格挡命中：青色星芒 + 后坐火花 + 护盾斩光 + 冲击环 */
export const hitBlockPreset: EffectPreset = {
  emitters: [
    burst({
      size: [16, 22],
      life: [0.11, 0.14],
      alpha: [0.5, 0],
      color: [CYAN, CYAN],
    }),
    burst({
      render: 'star',
      size: [26, 32],
      life: [0.12, 0.16],
      alpha: [1, 0],
      sizeJitter: [0.92, 1.06],
      rotation: [0, Math.PI * 2],
      spin: [-2.5, 2.5],
      spikes: 4,
      color: [CYAN, DEEP_BLUE],
    }),
    burst({
      count: [7, 9],
      speed: [300, 480],
      life: [0.1, 0.16],
      drag: 3,
      size: [26, 8],
      sizeJitter: [0.85, 1.15],
      color: [CYAN, CYAN],
      alpha: [0.85, 0],
      render: 'streak',
    }),
    burst({
      render: 'slash',
      size: [26, 30],
      aspect: 1.5,
      span: 2.4,
      life: [0.16, 0.2],
      alpha: [0.9, 0],
      color: [CYAN, DEEP_BLUE],
    }),
    burst({
      size: [12, 44],
      life: [0.16, 0.2],
      alpha: [0.8, 0],
      color: [CYAN, CYAN],
      render: 'ring',
    }),
  ],
};

