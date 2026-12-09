import { TAG_WHITELIST } from '../core/constants';
import type { ActionDef, HitDef } from '../core/types';

/**
 * 校验单个命中判定的语义合法性
 * @param action 所属动作
 * @param segmentFrom 所属帧段起点
 * @param segmentTo 所属帧段终点
 * @param hit 命中判定
 * @param actionIds 全部动作 id 集合
 * @param issues 错误收集列表
 */
function validateHit(
  action: ActionDef,
  segmentFrom: number,
  segmentTo: number,
  hit: HitDef,
  actionIds: ReadonlySet<string>,
  issues: string[],
): void {
  if (hit.from >= hit.to) {
    issues.push(`${action.id}: HitDef ${hit.id} 的活跃区间为空 [${hit.from}, ${hit.to})`);
  }
  if (hit.from < segmentFrom || hit.to > segmentTo) {
    issues.push(`${action.id}: HitDef ${hit.id} 的活跃区间超出所属帧段`);
  }
  if (!actionIds.has(hit.hitstun)) {
    issues.push(`${action.id}: HitDef ${hit.id} 引用了不存在的 hitstun 动作 ${hit.hitstun}`);
  }
  if (!actionIds.has(hit.blockstun)) {
    issues.push(`${action.id}: HitDef ${hit.id} 引用了不存在的 blockstun 动作 ${hit.blockstun}`);
  }
  if (hit.damage < 0) {
    issues.push(`${action.id}: HitDef ${hit.id} 的伤害不能为负`);
  }
  if (hit.selfPushback < 0) {
    issues.push(`${action.id}: HitDef ${hit.id} 的自身后退不能为负`);
  }
}

/**
 * 校验单个动作的结构与语义
 * @param action 需要校验的动作
 * @param actionIds 全部动作 id 集合
 * @param issues 错误收集列表
 */
function validateAction(
  action: ActionDef,
  actionIds: ReadonlySet<string>,
  issues: string[],
): void {
  if (action.frames <= 0) {
    issues.push(`${action.id}: 总帧数必须大于 0`);
    return;
  }
  if (action.segments.length === 0) {
    issues.push(`${action.id}: 至少需要一个帧段`);
    return;
  }

  let expectedFrom = 0;
  const hitIds = new Set<string>();

  for (const segment of action.segments) {
    if (segment.from !== expectedFrom) {
      issues.push(`${action.id}: 帧段不连续，期望起点 ${expectedFrom}，实际 ${segment.from}`);
    }
    if (segment.from >= segment.to) {
      issues.push(`${action.id}: 帧段区间为空 [${segment.from}, ${segment.to})`);
    }
    if (segment.to > action.frames) {
      issues.push(`${action.id}: 帧段 [${segment.from}, ${segment.to}) 超出总帧数 ${action.frames}`);
    }

    for (const rule of segment.cancel.tags) {
      if (!TAG_WHITELIST.includes(rule)) {
        issues.push(`${action.id}: 取消规则标签 "${rule}" 不在白名单内`);
      }
    }

    if (segment.hits) {
      for (const hit of segment.hits) {
        if (hitIds.has(hit.id)) {
          issues.push(`${action.id}: 同一动作内 HitDef id "${hit.id}" 重复`);
        }
        hitIds.add(hit.id);
        validateHit(action, segment.from, segment.to, hit, actionIds, issues);
      }
    }

    expectedFrom = segment.to;
  }

  if (expectedFrom !== action.frames) {
    issues.push(`${action.id}: 帧段未覆盖到总帧数 ${action.frames}，实际覆盖 ${expectedFrom}`);
  }

  if (action.rootMotion) {
    for (const key of action.rootMotion) {
      if (key.frame < 0 || key.frame >= action.frames) {
        issues.push(`${action.id}: 根位移帧 ${key.frame} 超出动作范围`);
      }
    }
  }
}

/**
 * 校验整批动作数据
 * @param actions 需要校验的动作列表
 * @returns 错误信息列表，空数组表示通过
 */
export function validateActions(actions: readonly ActionDef[]): string[] {
  const issues: string[] = [];
  const actionIds = new Set<string>();

  for (const action of actions) {
    if (actionIds.has(action.id)) {
      issues.push(`动作 id "${action.id}" 重复`);
    }
    actionIds.add(action.id);
  }

  for (const action of actions) {
    validateAction(action, actionIds, issues);
  }

  return issues;
}
