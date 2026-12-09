<script setup lang="ts">
import type { UiSnapshot } from '../game/core/types';

/** 暂停菜单所需的只读快照 */
const props = defineProps<{
  snapshot: UiSnapshot;
}>();

/** 暂停菜单发出的操作事件 */
const emit = defineEmits<{
  resume: [];
  restart: [];
  menu: [];
  stepFrame: [];
  toggleDebug: [];
}>();
</script>

<template>
  <div
    class="pause"
    role="dialog"
    aria-modal="true"
    aria-label="暂停菜单"
  >
    <div class="pause__panel">
      <p class="pause__eyebrow">
        PAUSE
      </p>
      <h1 class="pause__title">
        暂停
      </h1>

      <div class="pause__actions">
        <button
          type="button"
          class="pause__button pause__button--primary"
          @click="emit('resume')"
        >
          继续
        </button>
        <button
          type="button"
          class="pause__button"
          @click="emit('restart')"
        >
          重新开始
        </button>
        <button
          type="button"
          class="pause__button"
          @click="emit('menu')"
        >
          返回主菜单
        </button>
      </div>

      <div class="pause__debug">
        <span class="pause__debug-label">调试</span>
        <button
          type="button"
          class="pause__debug-button"
          @click="emit('stepFrame')"
        >
          单帧 (O)
        </button>
        <button
          type="button"
          class="pause__debug-button"
          @click="emit('toggleDebug')"
        >
          判定框：{{ props.snapshot.debug.showHitboxes ? '开' : '关' }} (B)
        </button>
      </div>

      <p class="pause__hint">
        Esc / P 继续 · R 重新开始
      </p>
    </div>
  </div>
</template>

<style scoped>
.pause {
  --cream: #efe6d2;
  --gold: #ffcf5c;
  position: absolute;
  inset: 0;
  z-index: 11;
  display: grid;
  place-items: center;
  padding: clamp(16px, 4vw, 60px);
  user-select: none;
  background:
    radial-gradient(ellipse at 50% 42%, rgba(255, 207, 92, 0.12), transparent 56%),
    rgba(4, 6, 11, 0.76);
  backdrop-filter: blur(3px) saturate(1.05);
  animation: pause-in 180ms ease-out both;
}

.pause__panel {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: min(380px, 88vw);
  padding: clamp(24px, 4vh, 38px) clamp(26px, 4vw, 46px);
  border: 3px solid var(--cream);
  background: linear-gradient(180deg, rgba(13, 18, 28, 0.97), rgba(6, 9, 15, 0.97));
  box-shadow:
    0 26px 70px rgba(0, 0, 0, 0.72),
    inset 0 0 0 2px rgba(255, 207, 92, 0.22);
  transform: skewX(-4deg);
}

.pause__panel::before,
.pause__panel::after {
  content: '';
  position: absolute;
  width: 18px;
  height: 18px;
  border: 2px solid var(--gold);
}

.pause__panel::before {
  top: -3px;
  left: -3px;
  border-right: none;
  border-bottom: none;
}

.pause__panel::after {
  right: -3px;
  bottom: -3px;
  border-top: none;
  border-left: none;
}

.pause__eyebrow {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.55em;
  text-indent: 0.55em;
  text-align: center;
  color: rgba(239, 230, 210, 0.72);
}

.pause__title {
  margin: 6px 0 clamp(18px, 3vh, 28px);
  font-size: clamp(34px, 4.4vw, 46px);
  font-style: italic;
  font-weight: 900;
  letter-spacing: 0.18em;
  text-indent: 0.18em;
  text-align: center;
  color: #fff4d6;
  text-shadow:
    0 4px 0 rgba(0, 0, 0, 0.4),
    0 0 28px rgba(255, 207, 92, 0.35);
}

.pause__actions {
  display: flex;
  flex-direction: column;
  gap: clamp(10px, 1.4vh, 14px);
}

.pause__button {
  padding: clamp(12px, 1.6vh, 15px) 24px;
  border: 2px solid rgba(239, 230, 210, 0.65);
  background: rgba(10, 14, 21, 0.9);
  color: var(--cream);
  font-size: clamp(18px, 1.6vw, 21px);
  font-weight: 700;
  letter-spacing: 0.3em;
  text-indent: 0.3em;
  cursor: pointer;
  transition:
    transform 140ms ease,
    background 140ms ease,
    color 140ms ease,
    border-color 140ms ease,
    box-shadow 140ms ease;
}

.pause__button:hover,
.pause__button:focus-visible {
  border-color: var(--gold);
  background: rgba(26, 36, 51, 0.95);
  color: #fff4d6;
  transform: translateY(-2px);
  box-shadow: 6px 6px 0 rgba(0, 0, 0, 0.35);
  outline: none;
}

.pause__button--primary {
  border-color: #fff3cf;
  background: linear-gradient(180deg, #ffe7a8, var(--gold));
  color: #151006;
}

.pause__button--primary:hover,
.pause__button--primary:focus-visible {
  background: linear-gradient(180deg, #fff0bd, #ffd977);
  color: #0a0803;
  box-shadow:
    6px 6px 0 rgba(0, 0, 0, 0.35),
    0 0 30px rgba(255, 207, 92, 0.4);
}

.pause__debug {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: clamp(18px, 3vh, 26px);
  padding-top: clamp(14px, 2.2vh, 18px);
  border-top: 2px solid rgba(239, 230, 210, 0.16);
}

.pause__debug-label {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.3em;
  text-indent: 0.3em;
  color: rgba(239, 230, 210, 0.5);
}

.pause__debug-button {
  padding: 8px 14px;
  border: 2px solid rgba(239, 230, 210, 0.35);
  background: rgba(12, 17, 26, 0.9);
  color: rgba(239, 230, 210, 0.9);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.14em;
  cursor: pointer;
  transition:
    background 140ms ease,
    border-color 140ms ease,
    color 140ms ease;
}

.pause__debug-button:hover,
.pause__debug-button:focus-visible {
  border-color: var(--gold);
  background: #1a2433;
  color: #fff4d6;
  outline: none;
}

.pause__hint {
  margin: clamp(14px, 2vh, 20px) 0 0;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-indent: 0.18em;
  text-align: center;
  color: rgba(239, 230, 210, 0.58);
}

@keyframes pause-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>