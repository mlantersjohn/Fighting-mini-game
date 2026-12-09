<script setup lang="ts">
import { ref, shallowRef } from 'vue';
import GameCanvas from './components/GameCanvas.vue';
import Hud from './components/Hud.vue';
import PauseMenu from './components/PauseMenu.vue';
import StartMenu from './components/StartMenu.vue';
import type { MatchSnapshot } from './game/core/match';
import type { UiSnapshot } from './game/core/types';
import type { MatchMode } from './game/modes';

/** 当前界面：标题菜单或对战 */
const screen = ref<'menu' | 'battle'>('menu');

/** 当前对战模式，单人时 P2 由 AI 控制 */
const mode = ref<MatchMode>('versus');

/** 画布组件引用，用于转发调试操作 */
const gameRef = ref<InstanceType<typeof GameCanvas> | null>(null);

/** 节流后的 UI 快照 */
const snapshot = shallowRef<UiSnapshot | null>(null);

/** 三局两胜的对局快照，用于 HUD 显示局分 */
const matchState = shallowRef<MatchSnapshot | null>(null);

/**
 * 接收画布组件发送的最新快照
 * @param next 最新快照
 */
function onSnapshot(next: UiSnapshot): void {
  snapshot.value = next;
}

/**
 * 接收画布组件发送的对局快照
 * @param next 最新对局快照
 */
function onMatchSnapshot(next: MatchSnapshot): void {
  matchState.value = next;
}

/** 切换暂停 */
function handleTogglePause(): void {
  gameRef.value?.togglePause();
}

/** 单帧步进 */
function handleStepFrame(): void {
  gameRef.value?.stepFrame();
}

/** 切换判定框 */
function handleToggleDebug(): void {
  gameRef.value?.toggleDebug();
}

/** 重置对局 */
function handleReset(): void {
  gameRef.value?.resetGame();
}

/** 从开始界面进入对战 */
function handleStart(next: MatchMode): void {
  mode.value = next;
  screen.value = 'battle';
}

/** 从最终胜利画面返回主菜单 */
function handleExit(): void {
  screen.value = 'menu';
  snapshot.value = null;
  matchState.value = null;
}
</script>

<template>
  <StartMenu
    v-if="screen === 'menu'"
    @start="handleStart"
  />

  <main
    v-else
    class="app"
  >
    <section class="stage">
      <GameCanvas
        ref="gameRef"
        :mode="mode"
        @snapshot="onSnapshot"
        @match-snapshot="onMatchSnapshot"
        @exit="handleExit"
      />
      <Hud
        v-if="snapshot"
        :snapshot="snapshot"
        :match="matchState"
        :mode="mode"
      />
      <PauseMenu
        v-if="snapshot && snapshot.paused"
        :snapshot="snapshot"
        @resume="handleTogglePause"
        @restart="handleReset"
        @menu="handleExit"
        @step-frame="handleStepFrame"
        @toggle-debug="handleToggleDebug"
      />
    </section>
  </main>
</template>

<style scoped>
.app {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: #07090d;
}

.stage {
  position: absolute;
  inset: 0;
}
</style>
