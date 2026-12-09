<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { MatchMode } from '../game/modes';

/** 菜单项标识 */
type MenuAction = 'solo' | 'versus' | 'options';

/** 菜单项定义 */
interface MenuItem {
  /** 项标识 */
  action: MenuAction;
  /** 显示名称 */
  label: string;
  /** 菜单项右侧的简短说明 */
  note: string;
}

/** 操作说明条目 */
interface KeyRow {
  /** 行为描述 */
  action: string;
  /** 对应按键 */
  keys: string;
}

/** 背景微尘粒子的外观参数 */
interface MoteSpec {
  /** 横向位置百分比 */
  left: number;
  /** 纵向位置百分比 */
  top: number;
  /** 直径，px */
  size: number;
  /** 峰值不透明度 */
  opacity: number;
  /** 单次漂浮时长，秒 */
  duration: number;
  /** 动画延迟，秒 */
  delay: number;
  /** 单次漂浮的横向偏移，px */
  drift: number;
  /** 粒子颜色 */
  color: string;
}

/** 菜单对外事件：开始对战，携带所选模式 */
const emit = defineEmits<{
  start: [mode: MatchMode];
}>();

/** 菜单项列表，顺序即显示顺序 */
const menuItems: MenuItem[] = [
  { action: 'solo', label: '单人对战', note: '挑战 AI' },
  { action: 'versus', label: '两人对战', note: '本地同屏' },
  { action: 'options', label: '选项', note: '按键说明' },
];

/** 当前高亮的菜单项下标，默认停在“两人对战” */
const activeIndex = ref<number>(1);

/** 操作说明面板是否展开 */
const optionsOpen = ref<boolean>(false);

/** P1 操作说明 */
const p1Keys: KeyRow[] = [
  { action: '移动', keys: 'A / D' },
  { action: '跳跃', keys: '空格' },
  { action: '跑步', keys: '方向 + 左 Shift' },
  { action: '轻拳', keys: 'J（空中为空中轻拳）' },
  { action: '轻脚', keys: 'K（空中为空中轻脚）' },
  { action: '重攻击', keys: 'U（仅地面）' },
  { action: '重踢', keys: 'I（空中为空中重踢）' },
];

/** P2 操作说明 */
const p2Keys: KeyRow[] = [
  { action: '移动', keys: '← / →' },
  { action: '跳跃', keys: '小键盘 0' },
  { action: '跑步', keys: '方向 + 右 Shift' },
  { action: '轻拳', keys: '小键盘 1' },
  { action: '轻脚', keys: '小键盘 2' },
  { action: '重攻击', keys: '小键盘 4' },
  { action: '重踢', keys: '小键盘 5' },
];

/** 通用与调试操作说明 */
const commonKeys: KeyRow[] = [
  { action: '格挡', keys: '按住“后”方向' },
  { action: '暂停菜单', keys: 'Esc / P' },
  { action: '单帧步进', keys: 'O' },
  { action: '判定框显示', keys: 'B' },
  { action: '重置对局', keys: 'R' },
];

/**
 * 用固定种子生成一组背景微尘，保证每次进入界面位置一致
 * @param count 粒子数量
 */
function createMotes(count: number): MoteSpec[] {
  /** 伪随机内部状态 */
  let seed = 20261128;
  /** 取值范围 0~1 的确定性随机数 */
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  /** 生成结果 */
  const motes: MoteSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    /** 暖色或冷色微光，暖色占比略高 */
    const warm = random() < 0.62;
    motes.push({
      left: random() * 100,
      top: 12 + random() * 76,
      size: 1.5 + random() * 2.6,
      opacity: 0.12 + random() * 0.22,
      duration: 9 + random() * 14,
      delay: -random() * 20,
      drift: (random() * 2 - 1) * 70,
      color: warm ? 'rgba(255, 203, 128, 0.9)' : 'rgba(150, 214, 255, 0.85)',
    });
  }
  return motes;
}

/** 背景微尘列表 */
const motes: MoteSpec[] = createMotes(30);

/**
 * 把微尘参数转换为内联样式
 * @param mote 微尘外观参数
 */
function moteStyle(mote: MoteSpec): Record<string, string> {
  return {
    left: `${mote.left}%`,
    top: `${mote.top}%`,
    width: `${mote.size}px`,
    height: `${mote.size}px`,
    background: mote.color,
    color: mote.color,
    animationDuration: `${mote.duration}s`,
    animationDelay: `${mote.delay}s`,
    '--mote-alpha': String(mote.opacity),
    '--mote-drift': `${mote.drift}px`,
  };
}

/**
 * 执行指定菜单项
 * @param index 菜单项下标
 */
function activate(index: number): void {
  /** 被激活的菜单项 */
  const item = menuItems[index];
  activeIndex.value = index;
  if (item.action === 'options') {
    optionsOpen.value = true;
    return;
  }
  emit('start', item.action === 'solo' ? 'solo' : 'versus');
}

/**
 * 鼠标移入时高亮对应菜单项
 * @param index 菜单项下标
 */
function hoverItem(index: number): void {
  activeIndex.value = index;
}

/** 关闭操作说明面板 */
function closeOptions(): void {
  optionsOpen.value = false;
}

/**
 * 处理开始界面键盘输入
 * @param event 键盘事件
 */
function onKeyDown(event: KeyboardEvent): void {
  if (optionsOpen.value) {
    if (event.code === 'Escape' || event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      closeOptions();
    }
    return;
  }

  if (event.code === 'ArrowDown') {
    event.preventDefault();
    activeIndex.value = (activeIndex.value + 1) % menuItems.length;
  } else if (event.code === 'ArrowUp') {
    event.preventDefault();
    activeIndex.value = (activeIndex.value + menuItems.length - 1) % menuItems.length;
  } else if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault();
    activate(activeIndex.value);
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
});
</script>

<template>
  <section class="menu">
    <div class="menu__frame">
      <div
        class="menu__backdrop"
        aria-hidden="true"
      >
        <div class="menu__rain" />
        <div class="menu__glow menu__glow--warm" />
        <div class="menu__glow menu__glow--cool" />
        <span
          v-for="(mote, index) in motes"
          :key="index"
          class="menu__mote"
          :style="moteStyle(mote)"
        />
      </div>

      <span
        class="menu__corner menu__corner--tl"
        aria-hidden="true"
      />
      <span
        class="menu__corner menu__corner--tr"
        aria-hidden="true"
      />
      <span
        class="menu__corner menu__corner--bl"
        aria-hidden="true"
      />
      <span
        class="menu__corner menu__corner--br"
        aria-hidden="true"
      />
      <span
        class="menu__crest"
        aria-hidden="true"
      />
      <span
        class="menu__crest menu__crest--bottom"
        aria-hidden="true"
      />
      <span
        class="menu__stud menu__stud--left"
        aria-hidden="true"
      />
      <span
        class="menu__stud menu__stud--right"
        aria-hidden="true"
      />

      <div class="menu__content">
        <p class="menu__eyebrow">
          NIGHT STREET FIGHTING
        </p>

        <div class="menu__hero">
          <span
            class="menu__ghost"
            aria-hidden="true"
          >
            K.O.
          </span>
          <h1 class="menu__title">
            格斗小游戏
          </h1>
        </div>

        <nav class="menu__list">
          <button
            v-for="(item, index) in menuItems"
            :key="item.action"
            type="button"
            class="menu__item"
            :class="{ 'menu__item--active': index === activeIndex }"
            @mouseenter="hoverItem(index)"
            @click="activate(index)"
          >
            <span class="menu__index">0{{ index + 1 }}</span>
            <span class="menu__label">{{ item.label }}</span>
            <span class="menu__note">{{ item.note }}</span>
            <span
              class="menu__chevron"
              aria-hidden="true"
            >
              ›
            </span>
          </button>
        </nav>

        <p class="menu__footer">
          <span class="menu__key">↑</span>
          <span class="menu__key">↓</span>
          选择
          <span class="menu__dot" />
          <span class="menu__key menu__key--wide">Enter</span>
          确认
        </p>
      </div>

      <div
        v-if="optionsOpen"
        class="menu__options"
        @click.self="closeOptions"
      >
        <div
          class="menu__options-panel"
          role="dialog"
          aria-label="操作说明"
        >
          <h2 class="menu__options-title">
            操作说明
          </h2>

          <div class="menu__options-grid">
            <section class="menu__keys">
              <h3>P1</h3>
              <dl>
                <template
                  v-for="row in p1Keys"
                  :key="row.action"
                >
                  <dt>{{ row.action }}</dt>
                  <dd>{{ row.keys }}</dd>
                </template>
              </dl>
            </section>

            <section class="menu__keys">
              <h3>P2</h3>
              <dl>
                <template
                  v-for="row in p2Keys"
                  :key="row.action"
                >
                  <dt>{{ row.action }}</dt>
                  <dd>{{ row.keys }}</dd>
                </template>
              </dl>
            </section>
          </div>

          <section class="menu__keys menu__keys--common">
            <h3>通用</h3>
            <dl>
              <template
                v-for="row in commonKeys"
                :key="row.action"
              >
                <dt>{{ row.action }}</dt>
                <dd>{{ row.keys }}</dd>
              </template>
            </dl>
          </section>

          <button
            type="button"
            class="menu__options-close"
            @click="closeOptions"
          >
            返回 (Esc)
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.menu {
  --cream: var(--site-fg, #efe6d2);
  --gold: #ffcf5c;
  --accent: var(--site-accent, #ff4b2b);
  --cyan: #63e4ff;
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  padding: calc(clamp(18px, 2.8vh, 32px) * var(--site-space, 1));
  overflow: hidden;
  background:
    radial-gradient(circle at 18% 14%, rgba(99, 228, 255, 0.1), transparent 42%),
    radial-gradient(circle at 82% 76%, rgba(255, 75, 43, 0.14), transparent 46%),
    #05070b;
  color: var(--cream);
}

.menu__backdrop {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.menu__rain {
  position: absolute;
  inset: -30% -10%;
  opacity: 0.5;
  background:
    repeating-linear-gradient(
      104deg,
      transparent 0 26px,
      rgba(168, 214, 255, 0.05) 26px 27px,
      transparent 27px 54px
    ),
    repeating-linear-gradient(
      100deg,
      transparent 0 41px,
      rgba(255, 206, 138, 0.035) 41px 42px,
      transparent 42px 83px
    );
  background-size: 140px 220px, 220px 320px;
  animation: menu-rain calc(2.2s * var(--site-motion, 1)) linear infinite;
}

.menu__glow {
  position: absolute;
  width: 60vmax;
  height: 60vmax;
  border-radius: 50%;
  filter: blur(70px);
  opacity: 0.55;
}

.menu__glow--warm {
  right: -18vmax;
  bottom: -26vmax;
  background: radial-gradient(circle, rgba(255, 95, 45, 0.3), transparent 62%);
  animation: menu-pulse calc(8s * var(--site-motion, 1)) ease-in-out infinite;
}

.menu__glow--cool {
  top: -28vmax;
  left: -16vmax;
  background: radial-gradient(circle, rgba(80, 206, 255, 0.2), transparent 64%);
  animation: menu-pulse calc(11s * var(--site-motion, 1)) ease-in-out infinite reverse;
}

.menu__mote {
  position: absolute;
  border-radius: 50%;
  box-shadow: 0 0 8px currentColor;
  animation-name: mote-float;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
  will-change: transform, opacity;
}

.menu__frame {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow: hidden;
  border: clamp(4px, 0.5vw, 7px) solid var(--cream);
  background:
    linear-gradient(180deg, rgba(14, 18, 27, 0.94) 0%, rgba(6, 9, 14, 0.97) 100%);
  box-shadow:
    0 0 0 2px rgba(0, 0, 0, 0.6),
    0 26px 80px rgba(0, 0, 0, 0.55),
    inset 0 0 0 4px #0a0d13,
    inset 0 0 0 5px rgba(255, 207, 92, 0.7),
    inset 0 0 0 7px rgba(0, 0, 0, 0.45),
    inset 0 0 120px rgba(0, 0, 0, 0.7);
}

.menu__frame::before {
  content: '';
  position: absolute;
  inset: 10px;
  z-index: 3;
  pointer-events: none;
  opacity: 0.72;
  background:
    linear-gradient(var(--gold), var(--gold)) left top / 34px 2px no-repeat,
    linear-gradient(var(--gold), var(--gold)) left top / 2px 34px no-repeat,
    linear-gradient(var(--gold), var(--gold)) right top / 34px 2px no-repeat,
    linear-gradient(var(--gold), var(--gold)) right top / 2px 34px no-repeat,
    linear-gradient(var(--gold), var(--gold)) left bottom / 34px 2px no-repeat,
    linear-gradient(var(--gold), var(--gold)) left bottom / 2px 34px no-repeat,
    linear-gradient(var(--gold), var(--gold)) right bottom / 34px 2px no-repeat,
    linear-gradient(var(--gold), var(--gold)) right bottom / 2px 34px no-repeat;
}

.menu__frame::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 6;
  pointer-events: none;
  background:
    repeating-linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.02) 0 1px,
      transparent 1px 3px
    ),
    radial-gradient(ellipse at 50% 42%, rgba(255, 140, 70, 0.08), transparent 58%);
}

.menu__corner {
  position: absolute;
  z-index: 7;
  width: clamp(26px, 3vw, 48px);
  height: clamp(26px, 3vw, 48px);
  border: 2px solid var(--gold);
  pointer-events: none;
  filter: drop-shadow(0 0 10px rgba(255, 207, 92, 0.35));
}

.menu__corner::after {
  content: '';
  position: absolute;
  width: clamp(7px, 0.7vw, 10px);
  height: clamp(7px, 0.7vw, 10px);
  background: var(--accent);
  transform: rotate(45deg);
  box-shadow: 0 0 12px rgba(255, 75, 43, 0.6);
}

.menu__corner--tl {
  top: clamp(-10px, -0.9vw, -6px);
  left: clamp(-10px, -0.9vw, -6px);
  border-right: none;
  border-bottom: none;
}

.menu__corner--tl::after {
  top: -4px;
  left: -4px;
}

.menu__corner--tr {
  top: clamp(-10px, -0.9vw, -6px);
  right: clamp(-10px, -0.9vw, -6px);
  border-left: none;
  border-bottom: none;
}

.menu__corner--tr::after {
  top: -4px;
  right: -4px;
}

.menu__corner--bl {
  bottom: clamp(-10px, -0.9vw, -6px);
  left: clamp(-10px, -0.9vw, -6px);
  border-right: none;
  border-top: none;
}

.menu__corner--bl::after {
  bottom: -4px;
  left: -4px;
}

.menu__corner--br {
  bottom: clamp(-10px, -0.9vw, -6px);
  right: clamp(-10px, -0.9vw, -6px);
  border-left: none;
  border-top: none;
}

.menu__corner--br::after {
  bottom: -4px;
  right: -4px;
}

.menu__crest {
  position: absolute;
  top: clamp(-14px, -1.2vw, -10px);
  left: 50%;
  z-index: 7;
  width: clamp(24px, 2.4vw, 36px);
  height: clamp(24px, 2.4vw, 36px);
  border: 2px solid var(--cream);
  background: #0a0d13;
  transform: translateX(-50%) rotate(45deg);
  box-shadow:
    0 0 0 4px #0a0d13,
    0 0 0 5px rgba(255, 207, 92, 0.65),
    0 0 22px rgba(255, 75, 43, 0.4);
  pointer-events: none;
}

.menu__crest::after {
  content: '';
  position: absolute;
  inset: 28%;
  background: var(--accent);
  box-shadow: 0 0 12px rgba(255, 75, 43, 0.7);
}

.menu__crest--bottom {
  top: auto;
  bottom: clamp(-14px, -1.2vw, -10px);
}

.menu__stud {
  position: absolute;
  top: 50%;
  z-index: 7;
  width: clamp(10px, 1vw, 14px);
  height: clamp(10px, 1vw, 14px);
  border: 2px solid var(--cream);
  background: #0a0d13;
  transform: translateY(-50%) rotate(45deg);
  box-shadow:
    0 0 0 3px #0a0d13,
    0 0 0 4px rgba(255, 207, 92, 0.6),
    0 0 14px rgba(255, 75, 43, 0.35);
  pointer-events: none;
}

.menu__stud--left {
  left: clamp(-8px, -0.7vw, -5px);
}

.menu__stud--right {
  right: clamp(-8px, -0.7vw, -5px);
}

.menu__content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  padding: clamp(28px, 6vh, 70px) clamp(20px, 5vw, 64px) clamp(18px, 3.4vh, 34px);
  text-align: center;
}

.menu__eyebrow {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 0;
  font-size: clamp(13px, 1.1vw, 16px);
  font-weight: 700;
  letter-spacing: 0.55em;
  text-indent: 0.55em;
  color: rgba(239, 230, 210, 0.62);
  white-space: nowrap;
}

.menu__eyebrow::before,
.menu__eyebrow::after {
  content: '';
  width: clamp(26px, 5vw, 70px);
  height: 2px;
  background: linear-gradient(90deg, transparent, rgba(255, 207, 92, 0.7));
}

.menu__eyebrow::after {
  background: linear-gradient(90deg, rgba(255, 207, 92, 0.7), transparent);
}

.menu__hero {
  position: relative;
  margin-top: clamp(10px, 2vh, 22px);
}

.menu__ghost {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -54%) skewX(-12deg);
  font-size: clamp(120px, 21vw, 300px);
  font-style: italic;
  font-weight: 900;
  line-height: 0.8;
  letter-spacing: -0.04em;
  color: transparent;
  -webkit-text-stroke: 2px rgba(239, 230, 210, 0.07);
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
}

.menu__title {
  position: relative;
  margin: 0;
  font-size: calc(clamp(42px, 6.6vw, 92px) * var(--site-type, 1));
  font-style: italic;
  font-weight: 900;
  letter-spacing: 0.12em;
  text-indent: 0.12em;
  line-height: 1;
  transform: skewX(-6deg);
  background: linear-gradient(180deg, #fff8e2 0%, #ffd166 44%, #ff7a3d 100%);
  background-clip: text;
  -webkit-background-clip: text;
  color: transparent;
  filter:
    drop-shadow(0 4px 0 rgba(0, 0, 0, 0.55))
    drop-shadow(0 0 34px rgba(255, 75, 43, 0.35));
}

.menu__list {
  display: flex;
  flex-direction: column;
  gap: clamp(10px, 1.4vh, 14px);
  width: min(460px, 78vw);
  margin-top: clamp(26px, 5vh, 54px);
}

.menu__item {
  position: relative;
  display: grid;
  grid-template-columns: auto 1fr auto auto;
  align-items: center;
  gap: clamp(10px, 1.2vw, 18px);
  padding: clamp(13px, 1.7vh, 18px) clamp(16px, 2vw, 24px);
  border: 2px solid rgba(239, 230, 210, 0.55);
  background: linear-gradient(100deg, rgba(12, 16, 24, 0.92), rgba(8, 11, 17, 0.86));
  color: var(--cream);
  text-align: left;
  cursor: pointer;
  transition:
    transform 150ms ease,
    background 150ms ease,
    color 150ms ease,
    border-color 150ms ease,
    box-shadow 150ms ease;
}

.menu__item::before {
  content: '';
  position: absolute;
  top: 50%;
  left: -3px;
  width: 4px;
  height: 0;
  background: var(--gold);
  transform: translateY(-50%);
  transition: height 160ms ease;
}

.menu__item:hover {
  border-color: var(--gold);
  background: rgba(24, 31, 44, 0.92);
}

.menu__item--active {
  border-color: var(--gold);
  background: linear-gradient(100deg, rgba(255, 94, 43, 0.94), rgba(255, 60, 30, 0.74) 62%, rgba(24, 17, 17, 0.9));
  color: #170a05;
  transform: translateX(10px);
  box-shadow:
    8px 8px 0 rgba(255, 75, 43, 0.22),
    0 0 34px rgba(255, 75, 43, 0.28);
}

.menu__item--active::before {
  height: 62%;
}

.menu__index {
  font-family: 'Consolas', 'Courier New', monospace;
  font-size: clamp(13px, 1vw, 15px);
  font-weight: 700;
  letter-spacing: 0.08em;
  opacity: 0.55;
}

.menu__label {
  font-size: clamp(19px, 1.7vw, 24px);
  font-weight: 700;
  letter-spacing: 0.3em;
  text-indent: 0.3em;
  white-space: nowrap;
}

.menu__note {
  font-size: clamp(13px, 1vw, 15px);
  font-weight: 600;
  letter-spacing: 0.14em;
  opacity: 0.55;
  white-space: nowrap;
}

.menu__chevron {
  font-size: clamp(20px, 1.8vw, 26px);
  font-weight: 900;
  opacity: 0.55;
  transform: translateY(-1px);
}

.menu__item--active .menu__index,
.menu__item--active .menu__note,
.menu__item--active .menu__chevron {
  opacity: 0.72;
}

.menu__footer {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: auto 0 0;
  padding-top: clamp(18px, 3vh, 28px);
  font-size: clamp(13px, 1.05vw, 15px);
  font-weight: 600;
  letter-spacing: 0.16em;
  color: rgba(239, 230, 210, 0.46);
}

.menu__key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 7px;
  border: 1px solid rgba(239, 230, 210, 0.34);
  background: rgba(10, 14, 21, 0.8);
  color: rgba(239, 230, 210, 0.72);
  font-size: 12px;
  letter-spacing: 0.08em;
}

.menu__key--wide {
  padding: 0 10px;
}

.menu__dot {
  width: 3px;
  height: 3px;
  margin: 0 4px;
  background: rgba(255, 207, 92, 0.55);
  transform: rotate(45deg);
}

.menu__options {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(16px, 4vh, 48px);
  background: rgba(4, 6, 10, 0.84);
  backdrop-filter: blur(3px);
}

.menu__options-panel {
  width: min(760px, 92%);
  max-height: 84%;
  overflow: auto;
  padding: clamp(20px, 3vh, 32px) clamp(22px, 3vw, 40px);
  border: 3px solid var(--cream);
  background: linear-gradient(180deg, #12161f 0%, #0a0d13 100%);
  box-shadow:
    14px 14px 0 rgba(255, 75, 43, 0.2),
    0 30px 80px rgba(0, 0, 0, 0.6);
  scrollbar-width: thin;
  scrollbar-color: rgba(239, 230, 210, 0.35) transparent;
}

.menu__options-title {
  margin: 0 0 22px;
  font-size: clamp(22px, 2vw, 28px);
  font-style: italic;
  letter-spacing: 8px;
  text-indent: 8px;
  color: var(--gold);
}

.menu__options-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
}

.menu__keys h3 {
  margin: 0 0 12px;
  font-size: 17px;
  letter-spacing: 4px;
  color: var(--accent);
}

.menu__keys dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 10px 20px;
  margin: 0;
  font-size: clamp(15px, 1.2vw, 18px);
}

.menu__keys dt {
  color: rgba(239, 230, 210, 0.5);
}

.menu__keys dd {
  margin: 0;
  color: var(--cream);
}

.menu__keys--common {
  margin-top: 24px;
  padding-top: 18px;
  border-top: 1px solid rgba(239, 230, 210, 0.18);
}

.menu__keys--common dl {
  grid-template-columns: repeat(3, auto 1fr);
}

.menu__options-close {
  margin-top: 28px;
  padding: 12px 26px;
  border: 3px solid var(--cream);
  background: transparent;
  color: var(--cream);
  font-size: 17px;
  letter-spacing: 3px;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
}

.menu__options-close:hover {
  border-color: var(--gold);
  background: var(--accent);
  color: #140a05;
}

@keyframes menu-rain {
  from {
    background-position: 0 0, 0 0;
  }
  to {
    background-position: -60px 220px, -80px 320px;
  }
}

@keyframes menu-pulse {
  0%,
  100% {
    opacity: 0.45;
  }
  50% {
    opacity: 0.68;
  }
}

@keyframes mote-float {
  0% {
    opacity: 0;
    transform: translate3d(0, 0, 0);
  }
  18% {
    opacity: var(--mote-alpha);
  }
  82% {
    opacity: var(--mote-alpha);
  }
  100% {
    opacity: 0;
    transform: translate3d(var(--mote-drift), -72px, 0);
  }
}

@media (max-width: 900px) {
  .menu__content {
    padding: 7vh 6vw 20px;
  }

  .menu__list {
    width: min(420px, 84vw);
    margin-top: 5vh;
  }

  .menu__note {
    display: none;
  }

  .menu__options-grid {
    grid-template-columns: 1fr;
  }

  .menu__keys--common dl {
    grid-template-columns: auto 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .menu__rain,
  .menu__glow,
  .menu__mote {
    animation: none;
  }
}

@media (max-height: 620px) {
  .menu__ghost {
    display: none;
  }

  .menu__list {
    margin-top: 20px;
  }

  .menu__footer {
    padding-top: 14px;
  }
}
</style>