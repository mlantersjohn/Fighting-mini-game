<script setup lang="ts">
import { computed } from 'vue';
import type { MatchSnapshot } from '../game/core/match';
import type { MatchMode } from '../game/modes';

/** 胜利画面入参 */
const props = defineProps<{
  /** 对局快照，阶段为 roundOver 或 matchOver */
  state: MatchSnapshot;
  /** 对战模式，用于区分 P2 是否由 AI 控制 */
  mode: MatchMode;
}>();

/** 胜利画面事件 */
const emit = defineEmits<{
  replay: [];
  menu: [];
}>();

/** 是否整场结算 */
const isFinal = computed(() => props.state.phase === 'matchOver');

/** 当前画面展示的胜者 */
const winner = computed(() => (isFinal.value ? props.state.matchWinner : props.state.roundWinner));

/** 胜者阵营样式类，决定主色 */
const sideClass = computed(() => {
  if (winner.value === 0) {
    return 'victory--p1';
  }
  if (winner.value === 1) {
    return 'victory--p2';
  }
  return 'victory--draw';
});

/** 胜者称呼 */
const winnerLabel = computed(() => {
  if (winner.value === null) {
    return '双方';
  }
  if (winner.value === 1 && props.mode === 'solo') {
    return 'P2 · AI';
  }
  return `P${winner.value + 1}`;
});

/** 次要文案 */
const subtitle = computed(() => {
  if (isFinal.value) {
    return `${winnerLabel.value} 获胜`;
  }
  if (winner.value === null) {
    return '双方倒下 · 本局重赛';
  }
  return `${winnerLabel.value} 拿下一局`;
});

/** 顶部小标题 */
const eyebrow = computed(() => (
  isFinal.value ? 'MATCH OVER · 三局两胜' : `ROUND ${props.state.round} · K.O.`
));

/** 主标题 */
const title = computed(() => (isFinal.value ? 'VICTORY' : 'WINNER'));
</script>

<template>
  <div
    class="victory"
    :class="[sideClass, { 'victory--final': isFinal, 'victory--round': !isFinal }]"
    :role="isFinal ? 'dialog' : 'status'"
    :aria-label="isFinal ? '最终胜利' : '本局胜利'"
  >
    <div
      class="victory__burst"
      aria-hidden="true"
    />
    <div
      class="victory__slash"
      aria-hidden="true"
    />
    <div
      class="victory__lines"
      aria-hidden="true"
    />

    <div class="victory__content">
      <p class="victory__eyebrow">
        {{ eyebrow }}
      </p>

      <h1 class="victory__title">
        {{ title }}
      </h1>

      <p class="victory__winner">
        {{ subtitle }}
      </p>

      <div
        class="victory__score"
        aria-label="当前比分"
      >
        <span class="victory__score-p1">{{ state.wins[0] }}</span>
        <span class="victory__score-colon">:</span>
        <span class="victory__score-p2">{{ state.wins[1] }}</span>
      </div>

      <p
        v-if="!isFinal"
        class="victory__hint"
      >
        下一局即将开始
      </p>

      <div
        v-else
        class="victory__actions"
      >
        <button
          type="button"
          class="victory__button"
          @click="emit('menu')"
        >
          返回主菜单
        </button>
        <button
          type="button"
          class="victory__button victory__button--primary"
          @click="emit('replay')"
        >
          再来一局
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.victory {
  --cream: #efe6d2;
  --gold: #ffcf5c;
  --accent: #4fe8ff;
  --accent-soft: rgba(79, 232, 255, 0.2);
  --accent-glow: rgba(79, 232, 255, 0.45);
  position: absolute;
  inset: 0;
  z-index: 12;
  display: grid;
  place-items: center;
  overflow: hidden;
  padding: clamp(16px, 4vw, 60px);
  pointer-events: none;
  user-select: none;
  background:
    radial-gradient(ellipse at 50% 40%, var(--accent-soft), transparent 58%),
    linear-gradient(
      180deg,
      rgba(4, 6, 11, 0.9) 0%,
      rgba(4, 6, 11, 0.6) 46%,
      rgba(4, 6, 11, 0.9) 100%
    );
  backdrop-filter: blur(2px) saturate(1.1);
  animation: victory-in 320ms ease-out both;
}

.victory--p1 {
  --accent: #4fe8ff;
  --accent-soft: rgba(79, 232, 255, 0.2);
  --accent-glow: rgba(79, 232, 255, 0.45);
}

.victory--p2 {
  --accent: #ff8a5c;
  --accent-soft: rgba(255, 138, 92, 0.2);
  --accent-glow: rgba(255, 138, 92, 0.45);
}

.victory--draw {
  --accent: #ffcf5c;
  --accent-soft: rgba(255, 207, 92, 0.18);
  --accent-glow: rgba(255, 207, 92, 0.4);
}

.victory--final {
  pointer-events: auto;
}

.victory--round {
  animation: victory-round 2400ms ease both;
}

.victory__burst {
  position: absolute;
  top: 44%;
  left: 50%;
  width: 150vmax;
  height: 150vmax;
  transform: translate(-50%, -50%);
  background: repeating-conic-gradient(
    from 0deg,
    var(--accent) 0deg 1.4deg,
    transparent 1.4deg 13deg
  );
  opacity: 0.12;
  mask-image: radial-gradient(circle, #000 18%, transparent 62%);
  -webkit-mask-image: radial-gradient(circle, #000 18%, transparent 62%);
  animation: victory-spin 28s linear infinite;
}

.victory__slash {
  position: absolute;
  top: 50%;
  left: -20%;
  right: -20%;
  height: clamp(70px, 14vh, 160px);
  transform: translateY(-50%) skewY(-6deg);
  background: linear-gradient(
    90deg,
    transparent,
    var(--accent-soft) 25%,
    rgba(255, 255, 255, 0.07) 50%,
    var(--accent-soft) 75%,
    transparent
  );
  mix-blend-mode: screen;
  opacity: 0.8;
}

.victory__lines {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.035) 0 1px,
    transparent 1px 4px
  );
  mix-blend-mode: overlay;
  opacity: 0.7;
}

.victory__content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  transform: skewX(-6deg);
}

.victory__eyebrow {
  display: flex;
  align-items: center;
  gap: clamp(10px, 1.6vw, 18px);
  margin: 0;
  font-size: clamp(16px, 1.4vw, 18px);
  font-weight: 700;
  letter-spacing: 0.5em;
  text-indent: 0.5em;
  color: var(--cream);
  opacity: 0.82;
  white-space: nowrap;
}

.victory__eyebrow::before,
.victory__eyebrow::after {
  content: '';
  width: clamp(28px, 6vw, 90px);
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--accent));
}

.victory__eyebrow::after {
  background: linear-gradient(90deg, var(--accent), transparent);
}

.victory__title {
  margin: clamp(8px, 1.4vh, 18px) 0 4px;
  font-size: clamp(64px, 12.5vw, 176px);
  font-style: italic;
  font-weight: 900;
  line-height: 0.86;
  letter-spacing: 0.02em;
  background: linear-gradient(
    180deg,
    #fff8e4 0%,
    #ffffff 30%,
    var(--accent) 82%,
    #2a1108 132%
  );
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
  -webkit-text-stroke: clamp(2px, 0.3vw, 4px) rgba(5, 7, 11, 0.92);
  filter:
    drop-shadow(0 10px 0 rgba(0, 0, 0, 0.4))
    drop-shadow(0 0 42px var(--accent-glow));
}

.victory__winner {
  margin: clamp(8px, 1.2vh, 14px) 0 0;
  font-size: clamp(19px, 2.1vw, 28px);
  font-weight: 700;
  letter-spacing: 0.35em;
  text-indent: 0.35em;
  color: var(--cream);
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.85);
}

.victory__score {
  display: flex;
  align-items: baseline;
  gap: clamp(10px, 1.6vw, 22px);
  margin-top: clamp(6px, 1vh, 12px);
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: clamp(28px, 3.6vw, 48px);
  font-style: italic;
  font-weight: 700;
}

.victory__score-p1 {
  color: #7bed9f;
}

.victory__score-p2 {
  color: #ffb347;
}

.victory__score-colon {
  font-size: 0.7em;
  color: rgba(239, 230, 210, 0.4);
}

.victory__hint {
  margin: clamp(18px, 3vh, 30px) 0 0;
  font-size: clamp(16px, 1.4vw, 19px);
  font-weight: 600;
  letter-spacing: 0.4em;
  text-indent: 0.4em;
  color: rgba(239, 230, 210, 0.72);
  animation: victory-pulse 1.1s ease-in-out infinite;
}

.victory__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: clamp(12px, 2vw, 22px);
  margin-top: clamp(24px, 4vh, 40px);
}

.victory__button {
  min-width: clamp(160px, 17vw, 220px);
  padding: clamp(11px, 1.5vh, 15px) clamp(20px, 2.2vw, 30px);
  border: 3px solid var(--cream);
  background: rgba(10, 13, 19, 0.82);
  color: var(--cream);
  font-size: clamp(17px, 1.6vw, 21px);
  font-weight: 700;
  letter-spacing: 0.34em;
  text-indent: 0.34em;
  cursor: pointer;
  transition:
    transform 140ms ease,
    background 140ms ease,
    color 140ms ease,
    border-color 140ms ease,
    box-shadow 140ms ease;
}

.victory__button:hover,
.victory__button:focus-visible {
  border-color: var(--gold);
  background: var(--accent);
  color: #0a0d12;
  transform: translateY(-2px);
  box-shadow: 8px 8px 0 rgba(0, 0, 0, 0.35);
  outline: none;
}

.victory__button--primary {
  border-color: #fff3cf;
  background: var(--accent);
  color: #0a0d12;
}

.victory__button--primary:hover,
.victory__button--primary:focus-visible {
  border-color: var(--gold);
  box-shadow:
    8px 8px 0 rgba(0, 0, 0, 0.35),
    0 0 30px var(--accent-glow);
}

@keyframes victory-in {
  from {
    opacity: 0;
    transform: scale(1.02);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes victory-round {
  0% {
    opacity: 0;
    transform: scale(1.02);
  }
  12% {
    opacity: 1;
    transform: none;
  }
  86% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: scale(1.01);
  }
}

@keyframes victory-spin {
  from {
    transform: translate(-50%, -50%) rotate(0deg);
  }
  to {
    transform: translate(-50%, -50%) rotate(360deg);
  }
}

@keyframes victory-pulse {
  0%,
  100% {
    opacity: 0.66;
  }
  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .victory,
  .victory--round,
  .victory__burst,
  .victory__hint {
    animation: none;
  }
}
</style>