<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { AiController } from '../game/ai/aiController';
import {
  DESIGN_HEIGHT,
} from '../game/core/constants';
import { FrameClock } from '../game/core/frameClock';
import { Game } from '../game/core/game';
import { Match, type MatchSnapshot } from '../game/core/match';
import type { RawInput, UiSnapshot } from '../game/core/types';
import { createGameConfig } from '../game/data/index';
import type { MatchMode } from '../game/modes';
import { Camera } from '../game/render/camera';
import { DebugRenderer } from '../game/render/debugRenderer';
import { EffectRenderer } from '../game/render/effectRenderer';
import { HitFlashState } from '../game/render/hitFlash';
import {
  collectMissingFrames,
  loadAtlases,
  type SpriteAtlas,
} from '../game/render/spriteAtlas';
import { SpriteRenderer } from '../game/render/spriteRenderer';
import MatchOverlay from './MatchOverlay.vue';

/** 组件向外发送只读快照 */
const emit = defineEmits<{
  snapshot: [snapshot: UiSnapshot];
  'match-snapshot': [snapshot: MatchSnapshot];
  exit: [];
}>();

/** 组件入参：对战模式，单人时 P2 由 AI 控制 */
const props = defineProps<{
  mode: MatchMode;
}>();

/** 画布元素引用 */
const canvasEl = ref<HTMLCanvasElement | null>(null);

/** 游戏内核实例，保持非响应式 */
const game = new Game(createGameConfig());

/** 三局两胜对局控制器 */
const match = new Match();

/** 结算阶段的响应式快照，null 表示战斗中 */
const matchView = ref<MatchSnapshot | null>(null);

/** 回合结算画面停留时长，毫秒，与胜利画面退场动画一致 */
const ROUND_OVERLAY_MS = 2400;

/** 自动进入下一局的定时器句柄 */
let roundOverTimer = 0;

/** 需要展示的结算快照，战斗阶段为 null */
const overlayState = computed(() => {
  /** 当前对局快照 */
  const current = matchView.value;
  if (!current || current.phase === 'fight') {
    return null;
  }
  return current;
});

/** 单人模式下的 P2 AI 控制器 */
const ai = new AiController();

/** 固定步长帧钟 */
const frameClock = new FrameClock();

/** 相机实例 */
const camera = new Camera();

/** 精灵渲染器，挂载后创建 */
let spriteRenderer: SpriteRenderer | null = null;

/** 调试渲染器，挂载后创建 */
let debugRenderer: DebugRenderer | null = null;

/** 命中特效渲染器，挂载后创建 */
let effectRenderer: EffectRenderer | null = null;

/** 受击闪白状态，纯表现层 */
const hitFlash = new HitFlashState();

/** 已按下的按键集合 */
const pressedKeys = new Set<string>();

/** requestAnimationFrame 句柄 */
let rafId = 0;

/** 最近一次发送快照的全局帧号 */
let lastEmitFrame = -1;

/** 读取 P1 原始输入 */
function readP1Input(): RawInput {
  return {
    left: pressedKeys.has('KeyA'),
    right: pressedKeys.has('KeyD'),
    up: pressedKeys.has('Space'),
    run: pressedKeys.has('ShiftLeft'),
    lightPunch: pressedKeys.has('KeyJ'),
    lightKick: pressedKeys.has('KeyK'),
    heavyAttack: pressedKeys.has('KeyU'),
    heavyKick: pressedKeys.has('KeyI'),
  };
}

/** 读取 P2 原始输入 */
function readP2Input(): RawInput {
  return {
    left: pressedKeys.has('ArrowLeft'),
    right: pressedKeys.has('ArrowRight'),
    up: pressedKeys.has('Numpad0'),
    run: pressedKeys.has('ShiftRight'),
    lightPunch: pressedKeys.has('Numpad1'),
    lightKick: pressedKeys.has('Numpad2'),
    heavyAttack: pressedKeys.has('Numpad4'),
    heavyKick: pressedKeys.has('Numpad5'),
  };
}

/**
 * 读取双方本帧原始输入，单人模式下 P2 交给 AI
 */
function readInputs(): [RawInput, RawInput] {
  /** P1 键盘输入 */
  const p1 = readP1Input();
  /** P2 键盘输入或 AI 输入 */
  const p2 = props.mode === 'solo' ? ai.update(game) : readP2Input();
  return [p1, p2];
}

/** 发送当前游戏快照 */
function emitSnapshot(): void {
  lastEmitFrame = game.frame;
  emit('snapshot', game.snapshot());
}

/** 切换暂停 */
function togglePause(): void {
  game.paused = !game.paused;
  frameClock.reset();
  emitSnapshot();
}

/** 暂停状态下推进一个逻辑帧 */
function stepFrame(): void {
  if (!game.paused) {
    game.paused = true;
  }
  /** 本帧双方输入 */
  const [p1, p2] = readInputs();
  game.step(p1, p2);
  emitSnapshot();
}

/** 切换判定框显示 */
function toggleDebug(): void {
  const next = !game.debug.showHitboxes;
  game.debug.showHitboxes = next;
  game.debug.showHurtboxes = next;
  emitSnapshot();
}

/** 同步对局快照到胜利画面与 HUD */
function syncMatch(): void {
  /** 最新对局快照 */
  const snapshot = match.snapshot();
  matchView.value = snapshot;
  emit('match-snapshot', snapshot);
}

/** 重置本局角色、AI 与表现层状态 */
function resetRoundState(): void {
  game.reset();
  ai.reset();
  hitFlash.clear();
  frameClock.reset();
  emitSnapshot();
}

/**
 * 进入下一局或原局重赛
 * @param replay 双倒时是否原局重赛
 */
function beginNextRound(replay: boolean): void {
  window.clearTimeout(roundOverTimer);
  roundOverTimer = 0;
  match.nextRound(replay);
  resetRoundState();
  syncMatch();
}

/** 本局结算后刷新画面，非终局时安排下一局 */
function onRoundSettled(): void {
  syncMatch();
  /** 结算瞬间的快照 */
  const snapshot = match.snapshot();
  window.clearTimeout(roundOverTimer);
  roundOverTimer = 0;
  if (snapshot.phase !== 'roundOver') {
    return;
  }
  roundOverTimer = window.setTimeout(() => {
    beginNextRound(snapshot.roundWinner === null);
  }, ROUND_OVERLAY_MS);
}

/** 最终胜利后重开整场对局 */
function handleReplay(): void {
  window.clearTimeout(roundOverTimer);
  roundOverTimer = 0;
  match.reset();
  resetRoundState();
  syncMatch();
}

/** 返回主菜单 */
function handleExit(): void {
  window.clearTimeout(roundOverTimer);
  roundOverTimer = 0;
  emit('exit');
}

/** 重置整场对局 */
function resetGame(): void {
  window.clearTimeout(roundOverTimer);
  roundOverTimer = 0;
  match.reset();
  resetRoundState();
  syncMatch();
}

defineExpose({
  togglePause,
  stepFrame,
  toggleDebug,
  resetGame,
});

/**
 * 处理按键按下
 * @param event 键盘事件
 */
function onKeyDown(event: KeyboardEvent): void {
  if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Space'].includes(event.code)) {
    event.preventDefault();
  }

  pressedKeys.add(event.code);

  if (event.repeat) {
    return;
  }

  if (event.code === 'KeyP') {
    togglePause();
  } else if (event.code === 'Escape') {
    if (match.phase === 'fight') {
      togglePause();
    }
  } else if (event.code === 'KeyO') {
    stepFrame();
  } else if (event.code === 'KeyB') {
    toggleDebug();
  } else if (event.code === 'KeyR') {
    resetGame();
  }
}

/**
 * 处理按键抬起
 * @param event 键盘事件
 */
function onKeyUp(event: KeyboardEvent): void {
  pressedKeys.delete(event.code);
}

/** 失焦时清空按键，避免卡键 */
function onWindowBlur(): void {
  pressedKeys.clear();
}

/** 按设备像素比设置画布后备缓冲尺寸，并同步自适应设计宽度 */
function resizeCanvas(): void {
  const canvas = canvasEl.value;
  if (!canvas) {
    return;
  }
  /** 设备像素比 */
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  camera.setViewWidth((DESIGN_HEIGHT * canvas.width) / canvas.height);
}

/**
 * 加载角色图集并刷新缺失帧清单
 * @param renderer 精灵渲染器
 */
async function prepareAtlases(renderer: SpriteRenderer): Promise<void> {
  const setups = game.getCharacterSetups();
  const configs = setups
    .filter((setup) => setup.atlasId !== null)
    .map((setup) => ({
      id: setup.atlasId as string,
      url: `/sprites/${setup.atlasId}.json`,
    }));

  const atlases: Map<string, SpriteAtlas> = await loadAtlases(configs);
  renderer.setAtlases(atlases);

  const missing = new Set<string>();
  for (const setup of setups) {
    for (const frame of collectMissingFrames(game.getActions(), atlases, setup.atlasId)) {
      missing.add(frame);
    }
  }
  game.setMissingSprites([...missing]);
  emitSnapshot();

  if (missing.size > 0 && import.meta.env.DEV) {
    console.warn('[sprites] 缺失帧清单:', [...missing].join(', '));
  }
}

/**
 * 主循环：固定步长推进逻辑，渲染读取当前状态
 * @param now 当前时间戳
 */
function tick(now: number): void {
  rafId = requestAnimationFrame(tick);

  if (game.paused || match.phase !== 'fight') {
    frameClock.reset();
  } else {
    frameClock.advance(now, () => {
      if (match.phase !== 'fight') {
        return;
      }
      /** 本帧双方输入 */
      const [p1, p2] = readInputs();
      game.step(p1, p2);
      if (match.step(game.actors)) {
        onRoundSettled();
      }
    });
  }

  camera.update(game.actors[0], game.actors[1]);

  /** 本帧需要交由表现层消费的命中事件 */
  const events = game.takeHitEvents();
  hitFlash.update(events);

  if (spriteRenderer) {
    spriteRenderer.draw(game, camera, hitFlash.strengths(game.frame));
  }
  if (effectRenderer) {
    effectRenderer.draw(game, camera, events);
  }
  if (debugRenderer && (game.debug.showHitboxes || game.debug.showHurtboxes)) {
    debugRenderer.draw(game, camera);
  }

  if (game.frame !== lastEmitFrame && game.frame % 2 === 0) {
    emitSnapshot();
  }
}

onMounted(() => {
  const canvas = canvasEl.value;
  if (!canvas) {
    return;
  }

  resizeCanvas();
  spriteRenderer = new SpriteRenderer(canvas);
  debugRenderer = new DebugRenderer(canvas);
  effectRenderer = new EffectRenderer(canvas);

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('resize', resizeCanvas);

  void prepareAtlases(spriteRenderer);
  emitSnapshot();
  syncMatch();

  rafId = requestAnimationFrame(tick);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId);
  window.clearTimeout(roundOverTimer);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  window.removeEventListener('blur', onWindowBlur);
  window.removeEventListener('resize', resizeCanvas);

  game.dispose();
  spriteRenderer?.dispose();
  spriteRenderer = null;
  debugRenderer = null;
  effectRenderer?.dispose();
  effectRenderer = null;
  pressedKeys.clear();
});
</script>

<template>
  <div class="game-canvas">
    <canvas
      ref="canvasEl"
      class="game-canvas__surface"
    />
    <MatchOverlay
      v-if="overlayState"
      :state="overlayState"
      :mode="mode"
      @replay="handleReplay"
      @menu="handleExit"
    />
  </div>
</template>

<style scoped>
.game-canvas {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #0b0e14;
}

.game-canvas__surface {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
