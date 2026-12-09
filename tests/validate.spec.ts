import { describe, expect, it } from 'vitest';
import { validateActions } from '../src/game/data/validate';
import type { ActionDef } from '../src/game/core/types';

/**
 * 构造最小合法动作
 * @param overrides 需要覆盖的字段
 */
function action(overrides: Partial<ActionDef>): ActionDef {
  return {
    id: 'base',
    frames: 10,
    tags: ['idle'],
    segments: [
      { from: 0, to: 10, cancel: { tags: [] } },
    ],
    ...overrides,
  };
}

describe('动作数据校验', () => {
  it('合法动作通过校验', () => {
    expect(validateActions([action({})])).toEqual([]);
  });

  it('拒绝帧段空隙', () => {
    const issues = validateActions([
      action({
        segments: [
          { from: 0, to: 4, cancel: { tags: [] } },
          { from: 5, to: 10, cancel: { tags: [] } },
        ],
      }),
    ]);
    expect(issues.some((issue) => issue.includes('帧段不连续'))).toBe(true);
  });

  it('拒绝未覆盖到总帧数的数据', () => {
    const issues = validateActions([
      action({
        segments: [
          { from: 0, to: 8, cancel: { tags: [] } },
        ],
      }),
    ]);
    expect(issues.some((issue) => issue.includes('未覆盖到总帧数'))).toBe(true);
  });

  it('拒绝重复的动作 id', () => {
    const issues = validateActions([action({}), action({})]);
    expect(issues.some((issue) => issue.includes('重复'))).toBe(true);
  });

  it('拒绝超出所属帧段的命中区间', () => {
    const issues = validateActions([
      action({
        segments: [
          {
            from: 0,
            to: 5,
            cancel: { tags: [] },
            hits: [
              {
                id: 'h1',
                from: 3,
                to: 7,
                box: { x: 0, y: 0, w: 10, h: 10 },
                damage: 1,
                hitstun: 'hit_light',
                blockstun: 'block_light',
                hitstop: [1, 1],
                pushback: 10,
                selfPushback: 0,
                priority: 1,
              },
            ],
          },
          { from: 5, to: 10, cancel: { tags: [] } },
        ],
      }),
    ]);
    expect(issues.some((issue) => issue.includes('超出所属帧段'))).toBe(true);
  });

  it('拒绝引用不存在的受击动作', () => {
    const issues = validateActions([
      action({
        segments: [
          {
            from: 0,
            to: 10,
            cancel: { tags: [] },
            hits: [
              {
                id: 'h1',
                from: 2,
                to: 4,
                box: { x: 0, y: 0, w: 10, h: 10 },
                damage: 1,
                hitstun: 'missing_hit',
                blockstun: 'missing_block',
                hitstop: [1, 1],
                pushback: 10,
                selfPushback: 0,
                priority: 1,
              },
            ],
          },
        ],
      }),
    ]);
    expect(issues.some((issue) => issue.includes('hitstun'))).toBe(true);
    expect(issues.some((issue) => issue.includes('blockstun'))).toBe(true);
  });

  it('拒绝白名单外的取消标签', () => {
    const issues = validateActions([
      action({
        segments: [
          { from: 0, to: 10, cancel: { tags: ['teleport'] } },
        ],
      }),
    ]);
    expect(issues.some((issue) => issue.includes('不在白名单内'))).toBe(true);
  });
});
