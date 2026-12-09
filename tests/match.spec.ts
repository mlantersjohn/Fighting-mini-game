import { describe, expect, it } from 'vitest';
import { Match } from '../src/game/core/match';
import type { Actor } from '../src/game/core/types';

/**
 * 构造只带血量与动作状态的测试角色
 * @param hp 当前血量
 * @param actionId 当前动作 id，null 表示无动作
 */
function makeActor(hp: number, actionId: string | null = null): Actor {
  return {
    hp,
    action: actionId ? { def: { id: actionId } } : null,
  } as unknown as Actor;
}

/**
 * 持续推进对局直到本局结算
 * @param match 对局控制器
 * @param actors 双方角色
 */
function settleRound(match: Match, actors: readonly [Actor, Actor]): void {
  for (let i = 0; i < 400; i += 1) {
    if (match.step(actors)) {
      return;
    }
  }
  throw new Error('对局未在 400 帧内结算');
}

describe('三局两胜对局流程', () => {
  it('先赢两局直接结束对局', () => {
    /** 对局控制器 */
    const match = new Match();
    /** 双方角色，P2 每局都被击倒 */
    const actors: [Actor, Actor] = [makeActor(100), makeActor(0, 'ko_down')];
    /** 当前对局快照 */
    let snapshot = match.snapshot();

    settleRound(match, actors);
    snapshot = match.snapshot();
    expect(snapshot.phase).toBe('roundOver');
    expect(snapshot.roundWinner).toBe(0);
    expect(snapshot.wins).toEqual([1, 0]);

    match.nextRound(false);
    snapshot = match.snapshot();
    expect(snapshot.round).toBe(2);
    expect(snapshot.phase).toBe('fight');

    settleRound(match, actors);
    snapshot = match.snapshot();
    expect(snapshot.phase).toBe('matchOver');
    expect(snapshot.matchWinner).toBe(0);
    expect(snapshot.wins).toEqual([2, 0]);
  });

  it('打满三局后以 2:1 结束', () => {
    /** 对局控制器 */
    const match = new Match();
    /** P2 倒地的角色组 */
    const p2Down: [Actor, Actor] = [makeActor(100), makeActor(0, 'ko_down')];
    /** P1 倒地的角色组 */
    const p1Down: [Actor, Actor] = [makeActor(0, 'ko_down'), makeActor(100)];

    settleRound(match, p2Down);
    match.nextRound(false);
    settleRound(match, p1Down);
    /** 第二局结算后的快照 */
    const afterSecond = match.snapshot();
    expect(afterSecond.round).toBe(2);
    expect(afterSecond.wins).toEqual([1, 1]);
    expect(afterSecond.phase).toBe('roundOver');

    match.nextRound(false);
    /** 第三局开始时的快照 */
    const beforeFinal = match.snapshot();
    expect(beforeFinal.round).toBe(3);
    expect(beforeFinal.wins).toEqual([1, 1]);
    expect(beforeFinal.phase).toBe('fight');

    settleRound(match, p2Down);
    /** 终局后的快照 */
    const final = match.snapshot();
    expect(final.phase).toBe('matchOver');
    expect(final.matchWinner).toBe(0);
    expect(final.wins).toEqual([2, 1]);
  });

  it('双 KO 不计分并原局重赛', () => {
    /** 对局控制器 */
    const match = new Match();
    /** 双方同时倒地的角色组 */
    const actors: [Actor, Actor] = [makeActor(0, 'ko_down'), makeActor(0, 'ko_down')];

    settleRound(match, actors);
    /** 双倒后的快照 */
    const snapshot = match.snapshot();
    expect(snapshot.phase).toBe('roundOver');
    expect(snapshot.roundWinner).toBeNull();
    expect(snapshot.wins).toEqual([0, 0]);

    match.nextRound(true);
    /** 重赛后的快照 */
    const replay = match.snapshot();
    expect(replay.round).toBe(1);
    expect(replay.phase).toBe('fight');
  });

  it('倒地动作播完前不结算', () => {
    /** 对局控制器 */
    const match = new Match();
    /** 双方角色，P2 仍在腾空 */
    const actors: [Actor, Actor] = [makeActor(100), makeActor(0, 'ko')];

    for (let i = 0; i < 44; i += 1) {
      expect(match.step(actors)).toBe(false);
    }
    expect(match.snapshot().phase).toBe('fight');

    actors[1] = makeActor(0, 'ko_down');
    settleRound(match, actors);
    expect(match.snapshot().phase).toBe('roundOver');
  });

  it('重置后回到第一局与零比分', () => {
    /** 对局控制器 */
    const match = new Match();
    /** 双方角色 */
    const actors: [Actor, Actor] = [makeActor(100), makeActor(0, 'ko_down')];

    settleRound(match, actors);
    match.nextRound(false);
    match.reset();
    /** 重置后的快照 */
    const snapshot = match.snapshot();
    expect(snapshot.round).toBe(1);
    expect(snapshot.wins).toEqual([0, 0]);
    expect(snapshot.phase).toBe('fight');
    expect(snapshot.roundWinner).toBeNull();
    expect(snapshot.matchWinner).toBeNull();
  });
});