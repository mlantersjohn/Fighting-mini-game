import type { Actor, Box2 } from './types';

/** 复用的世界坐标临时框，避免逐帧分配 */
const scratchWorldBox: Box2 = { x: 0, y: 0, w: 0, h: 0 };

/**
 * 把本地 AABB 转换到世界坐标
 * @param box 本地坐标框
 * @param actor 需要读取位置与朝向的角色
 * @param out 可选的输出框，默认使用模块级临时框
 */
export function toWorld(box: Box2, actor: Actor, out: Box2 = scratchWorldBox): Box2 {
  out.w = box.w;
  out.h = box.h;
  out.y = actor.pos.y + box.y;
  out.x = actor.facing === 1
    ? actor.pos.x + box.x
    : actor.pos.x - box.x - box.w;
  return out;
}

/**
 * 判断两个 AABB 是否重叠
 * @param a 第一个框
 * @param b 第二个框
 */
export function overlap(a: Box2, b: Box2): boolean {
  return a.x < b.x + b.w
    && a.x + a.w > b.x
    && a.y < b.y + b.h
    && a.y + a.h > b.y;
}

/**
 * 把数值限制在闭区间内
 * @param value 输入值
 * @param min 下限
 * @param max 上限
 */
export function clamp(value: number, min: number, max: number): number {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

/**
 * 让数值以固定步长逼近目标值
 * @param current 当前值
 * @param target 目标值
 * @param delta 单次最大变化量
 */
export function approach(current: number, target: number, delta: number): number {
  if (current < target) {
    return Math.min(current + delta, target);
  }
  if (current > target) {
    return Math.max(current - delta, target);
  }
  return current;
}
