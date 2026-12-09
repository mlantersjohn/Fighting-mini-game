import type { Tag } from './types';

/**
 * 判断规则标签是否匹配目标标签，规则可写父级
 * @param rule 取消规则中的标签，可为 '*' 或父级
 * @param tag 动作自身的标签
 */
export function tagMatches(rule: Tag, tag: Tag): boolean {
  return rule === '*' || tag === rule || tag.startsWith(rule + '.');
}

/**
 * 判断是否存在任一规则与任一标签匹配
 * @param rules 规则标签列表
 * @param tags 动作标签列表
 */
export function matchesAnyTag(rules: readonly Tag[], tags: readonly Tag[]): boolean {
  return rules.some((rule) => tags.some((tag) => tagMatches(rule, tag)));
}
