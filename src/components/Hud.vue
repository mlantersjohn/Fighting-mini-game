<script setup lang="ts">
import { computed } from 'vue';
import { WINS_TO_TAKE_MATCH, type MatchSnapshot } from '../game/core/match';
import type { UiSnapshot } from '../game/core/types';
import type { MatchMode } from '../game/modes';

/** HUD 所需的只读快照与对战模式 */
const props = defineProps<{
  snapshot: UiSnapshot;
  match: MatchSnapshot | null;
  mode: MatchMode;
}>();

/** P1 血量百分比 */
const p1HpPercent = computed(() => {
  const actor = props.snapshot.actors[0];
  return `${Math.max(0, (actor.hp / actor.maxHp) * 100)}%`;
});

/** P2 血量百分比 */
const p2HpPercent = computed(() => {
  const actor = props.snapshot.actors[1];
  return `${Math.max(0, (actor.hp / actor.maxHp) * 100)}%`;
});

/** P1 已赢局数 */
const p1Wins = computed(() => props.match?.wins[0] ?? 0);

/** P2 已赢局数 */
const p2Wins = computed(() => props.match?.wins[1] ?? 0);

/** P2 名称，单人模式标明 AI */
const p2Name = computed(() => (props.mode === 'solo' ? 'P2 · AI' : 'P2'));
</script>

<template>
  <div class="hud">
    <div class="hud__top">
      <div class="hud__player hud__player--p1">
        <div class="hud__meta">
          <span class="hud__badge">P1</span>
          <span class="hud__wins">
            <i
              v-for="slot in WINS_TO_TAKE_MATCH"
              :key="slot"
              class="hud__win"
              :class="{ 'hud__win--on': p1Wins >= slot }"
            />
          </span>
        </div>
        <div class="hud__bar">
          <div
            class="hud__bar-fill"
            :style="{ width: p1HpPercent }"
          />
        </div>
      </div>

      <div class="hud__center">
        <div
          v-if="match"
          class="hud__round"
        >
          ROUND {{ match.round }}
        </div>
      </div>

      <div class="hud__player hud__player--p2">
        <div class="hud__meta">
          <span class="hud__wins">
            <i
              v-for="slot in WINS_TO_TAKE_MATCH"
              :key="slot"
              class="hud__win"
              :class="{ 'hud__win--on': p2Wins >= slot }"
            />
          </span>
          <span class="hud__badge">{{ p2Name }}</span>
        </div>
        <div class="hud__bar">
          <div
            class="hud__bar-fill hud__bar-fill--p2"
            :style="{ width: p2HpPercent }"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
  padding: clamp(16px, 2.2vh, 26px) clamp(20px, 2.4vw, 36px);
}

.hud::before {
  content: '';
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  height: clamp(100px, 16vh, 150px);
  background: linear-gradient(180deg, rgba(3, 6, 11, 0.78), rgba(3, 6, 11, 0));
}

.hud__top {
  position: relative;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: clamp(24px, 4vw, 64px);
  align-items: start;
}

.hud__player--p2 {
  text-align: right;
}

.hud__meta {
  display: flex;
  align-items: center;
  gap: clamp(10px, 1vw, 14px);
  margin-bottom: 8px;
}

.hud__player--p2 .hud__meta {
  justify-content: flex-end;
}

.hud__badge {
  font-size: clamp(18px, 1.7vw, 24px);
  font-style: italic;
  font-weight: 900;
  letter-spacing: 3px;
  color: #eef7ff;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.8);
  transform: skewX(-8deg);
}

.hud__player--p1 .hud__badge {
  padding-left: 12px;
  border-left: 4px solid #7bed9f;
}

.hud__player--p2 .hud__badge {
  padding-right: 12px;
  border-right: 4px solid #ffb347;
}

.hud__wins {
  display: inline-flex;
  gap: 6px;
}

.hud__win {
  width: 11px;
  height: 11px;
  border: 2px solid rgba(238, 247, 255, 0.35);
  transform: skewX(-12deg);
  transition: background 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
}

.hud__win--on {
  border-color: #c9ffdd;
  background: #7bed9f;
  box-shadow: 0 0 12px rgba(123, 237, 159, 0.85);
}

.hud__player--p2 .hud__win--on {
  border-color: #ffe3bd;
  background: #ffb347;
  box-shadow: 0 0 12px rgba(255, 179, 71, 0.85);
}

.hud__bar {
  position: relative;
  height: clamp(20px, 2.6vh, 26px);
  border: 2px solid rgba(239, 230, 210, 0.8);
  background: linear-gradient(180deg, rgba(5, 9, 15, 0.95), rgba(13, 19, 29, 0.95));
  box-shadow:
    0 6px 18px rgba(0, 0, 0, 0.55),
    inset 0 0 12px rgba(0, 0, 0, 0.8);
  overflow: hidden;
  transform: skewX(-12deg);
}

.hud__player--p2 .hud__bar {
  transform: scaleX(-1) skewX(-12deg);
}

.hud__bar-fill {
  height: 100%;
  background: linear-gradient(180deg, #b6ffcb 0%, #58e38c 45%, #1f9d57 100%);
  box-shadow: inset 0 -6px 0 rgba(0, 0, 0, 0.22);
  transition: width 90ms linear;
}

.hud__bar-fill--p2 {
  background: linear-gradient(180deg, #ffd9a8 0%, #ffa955 45%, #d96a1f 100%);
}

.hud__bar::after {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    90deg,
    transparent 0 calc(10% - 1px),
    rgba(0, 0, 0, 0.22) calc(10% - 1px) 10%
  );
  pointer-events: none;
}

.hud__center {
  min-width: clamp(90px, 10vw, 150px);
  padding-top: 2px;
  text-align: center;
}

.hud__round {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: clamp(10px, 1vw, 16px);
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: clamp(16px, 1.4vw, 20px);
  font-weight: 700;
  letter-spacing: 4px;
  color: #ffe7b3;
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.9);
}

.hud__round::before,
.hud__round::after {
  content: '';
  width: clamp(14px, 2vw, 34px);
  height: 2px;
  background: linear-gradient(90deg, transparent, rgba(255, 207, 92, 0.7));
}

.hud__round::after {
  transform: scaleX(-1);
}
</style>