# 格斗小游戏（2D 精灵版）

基于 **Vue 3 + TypeScript + Canvas 2D** 的本地双人格斗小游戏框架。

- 逻辑帧固定 60Hz，攻击/受击判定精确到帧，完全独立于动画
- 动作数据驱动，取消规则由标签解析，不使用状态机
- 内核纯 TypeScript，可 headless 运行，具备确定性（为回滚联机预留）
- 无美术资源时自动使用色块剪影占位，逻辑与判定仍可完整调试

完整设计见 [docs/开发方案.md](docs/开发方案.md)。

---

## 在线试玩

直接打开：**https://mini-fighter-jgi5w6ohzol.qoder.zone/**

无需安装，浏览器即可游玩，支持单人对战与本地双人对战。

### 界面预览

| 开始界面 | 操作说明 |
|---|---|
| ![开始界面](docs/images/menu.png) | ![操作说明](docs/images/options.png) |

| 对战画面 | 暂停菜单 |
|---|---|
| ![对战画面](docs/images/battle.png) | ![暂停菜单](docs/images/pause.png) |

![K.O. 结算](docs/images/result.png)

### 对局演示

![对局演示](docs/media/gameplay.gif)

[观看完整视频](docs/media/gameplay.mp4)

---

## 1. 环境要求

| 项目 | 要求 |
|---|---|
| Node.js | 18 及以上（开发使用 v24） |
| npm | 9 及以上 |
| 浏览器 | 支持 Canvas 2D 的现代浏览器（Chrome / Edge / Firefox） |

---

## 2. 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 启动开发服务器
npm run dev
```

启动后访问终端输出的地址，默认：

```text
http://localhost:5173/
```

首次启动时若未提供精灵图集，控制台会出现缺失帧清单警告，角色以占位剪影显示，属于正常现象。

---

## 3. 常用命令

| 命令 | 说明 |
|---|---|
| `npm run dev` | 启动开发服务器（默认端口 5173） |
| `npm run build` | 类型检查并构建生产包，输出到 `dist/` |
| `npm run preview` | 本地预览生产构建结果 |
| `npm run test` | 运行全部单元测试（取消 / 判定 / 校验 / 确定性） |
| `npm run test:watch` | 监听模式运行测试 |
| `npm run lint` | ESLint 代码规范检查 |
| `npm run validate:sprites` | 校验动作数据与精灵图集的一致性 |
| `npm run build:sprites` | 从 `sources/animations` 打包生成角色图集 |
| `npm run gen:anim` | 从图集帧名生成 `anim` 配置模板 |

指定图集生成动画模板：

```bash
npm run gen:anim -- public/sprites/fighterA.json
```

> Windows PowerShell 下若参数传递异常，可直接使用：
> `npx tsx scripts/gen-anim-template.ts public/sprites/fighterA.json`

提交前建议依次执行：

```bash
npm run validate:sprites
npm run test
npm run lint
```

---

## 4. 操作说明

### 4.1 开始界面

启动后先进入标题界面：`↑` / `↓` 选择，`Enter` 或鼠标点击确认。“两人对战”为本地双人；“单人对战”由 AI 控制 P2 与玩家对战；“选项”展示 P1/P2 按键说明，按 `Esc` 返回。

对战画面铺满整个窗口，HUD 浮在顶部；按 `Esc` 打开暂停菜单（继续 / 重新开始 / 返回主菜单，并集中单帧与判定框调试按钮）。设计高度固定 720，可视宽度随窗口比例扩展，宽屏只露出更多场地外背景，窄于场地时镜头跟随双方，不做缩放。

标题界面为居中霓虹标题 + 菜单按钮，背景包含雨丝、暖冷光晕与低透明度漂浮微尘；不再展示 P1/P2 人物海报。

### 4.2 对战按键

| 功能 | P1 | P2 |
|---|---|---|
| 左 / 右 | `A` / `D` | `←` / `→` |
| 跳跃 | `空格` | 小键盘 `0` |
| 跑步 | 按住前进方向 + 左 `Shift` | 按住前进方向 + 右 `Shift` |
| 轻拳 | `J` | 小键盘 `1` |
| 轻脚 | `K` | 小键盘 `2` |
| 重攻击 | `U` | 小键盘 `4` |
| 重踢 | `I` | 小键盘 `5` |
| 格挡 | 按住"后"方向 | 按住"后"方向 |

- 方向按相对朝向解释：面向右时"后"为左，面向左时"后"为右。按住后方向时，只要对手进入攻击动作（不论距离）就切格挡姿态并原地不动；被命中只掉少量削减伤害（原伤害 10% 向上取整，1~2 点）。
- 重攻击仅地面可用；重踢在空中会变为空中重踢，触发后固定前冲 200px 再下落。
- 空中攻击需离地 80px 以上才能起手，低于该高度按键会留在输入缓冲中，落地后可解析成地面招。
- P2 的跳跃键为小键盘 `0`，攻击键为小键盘数字键，无小键盘时可外接键盘使用。
- 无方向输入且无动作时自动回到待机；动作结束自动接续待机或移动。

### 4.3 暂停菜单与调试快捷键

| 按键 | 功能 |
|---|---|
| `Esc` / `P` | 打开或关闭暂停菜单 |
| `O` | 单帧步进（未暂停时自动先暂停） |
| `B` | 切换判定框显示 |
| `R` | 重新开始整场对局 |

暂停菜单内提供“继续”“重新开始”“返回主菜单”，以及单帧、判定框两个调试按钮；对局中途可随时通过 `Esc` 返回标题或重开。

判定框颜色约定：

| 颜色 | 含义 |
|---|---|
| 红色实线 | 攻击判定框 |
| 绿色实线 | 受击判定框 |
| 黄色虚线 | 无敌帧受击框 |
| 蓝色十字 | 脚底轴心 / 逻辑原点 |

界面底部帧条显示动作时间轴：红色为攻击活跃段，绿色为可取消段，灰色为不可取消段，黄色为无敌段，白色竖线为当前帧。

---

## 5. 精灵资源接入

### 5.1 目录与文件

在 `public/sprites/` 下按角色放置 `JSON + PNG`：

推荐把源素材按 `sources/animations/<动作id>/R/*.png` 放置（`R` 表示朝右，朝左由渲染自动镜像），然后执行：

```bash
npm run build:sprites
```

脚本会按文件名自然排序，将帧命名为 `<动作id>_<序号>`，自动裁掉透明边、统一脚底轴心，并输出 `public/sprites/fighterA.png` 与 `fighterA.json`。尚未提供素材的动作继续使用占位剪影。

```text
public/sprites/
├─ fighterA.json
├─ fighterA.png
├─ fighterB.json
└─ fighterB.png
```

图集元数据格式：

```json
{
  "image": "fighterA.png",
  "frameWidth": 128,
  "frameHeight": 192,
  "frames": {
    "idle_0": { "x": 0, "y": 0, "w": 96, "h": 170, "pivotX": 48, "pivotY": 170 },
    "light_1_0": { "x": 96, "y": 0, "w": 140, "h": 170, "pivotX": 60, "pivotY": 170 }
  }
}
```

- 帧名规范：`<动作id>_<序号>`，序号从 0 开始。
- `pivotX / pivotY`：帧左上角到"脚底中心"的偏移，缺省为 `(w/2, h)`。
- 允许裁剪透明边缘，但 pivot 必须保证动作切换时不跳位。
- 图集未加载、帧缺失或动作未配置 `anim` 时，自动回退到占位剪影。

### 5.2 生成动画配置

从图集帧名批量生成 `anim` 配置模板：

```bash
npm run gen:anim -- public/sprites/fighterA.json
```

将输出形如：

```ts
export const animTemplates = {
  idle: { frames: ['idle_0', 'idle_1'] },
  light_1: { frames: ['light_1_0', 'light_1_1', 'light_1_2'] },
};
```

把对应片段填入 `src/game/characters/fighterA/actions.ts` 中动作的 `anim` 字段即可。

### 5.3 法向图与体积光照

动作可同时提供法向图，让精灵在运行时呈现体积感：

- 源目录：`sources/normal/<动作id>/<动作id>R/normal0000` 起编号（RGB PNG，8/16 位均可），帧数必须与颜色帧一致，画布对齐方式与颜色帧相同。
- `npm run build:sprites` 会输出同布局的 `fighterA_normal.png`，并在图集 JSON 中写入 `normalImage`。
- 渲染层使用 WebGL 着色器（漫反射 + 边缘光），逐帧判断是否有法向数据；没有法向数据的动作保持原色。
- WebGL 不可用时自动回退 Canvas2D 渲染，逻辑与判定不受影响。
- 光照方向为固定屏幕方向，可在 `src/game/render/normalShaderRenderer.ts` 的 `LIGHT_DIRECTION` 调整。

### 5.4 资源校验

```bash
npm run validate:sprites
```

校验内容：

- 图集 JSON 可解析，引用的 PNG（含可选法向图）存在
- 帧宽高合法，pivot 不越界
- 动作帧段连续、无空隙、完整覆盖总帧数
- HitDef 活跃区间落在所属帧段内
- hitstun / blockstun 引用的动作存在
- 取消标签在白名单内
- 动作引用的帧在图集中存在；全部帧都未提供时给出待提供提醒

校验失败返回非 0 退出码，可作为提交或 CI 前置检查。

---

## 6. 修改动作数据

动作数据位于：

```text
src/game/characters/fighterA/actions.ts
src/game/characters/fighterB/index.ts   # 首版复用 fighterA
```

关键字段：

| 字段 | 说明 |
|---|---|
| `frames` | 逻辑总帧数，权威值，与动画帧数无强制关系 |
| `tags` | 动作标签，如 `attack.light`，供取消规则匹配 |
| `segments[].cancel.tags` | 本帧段允许被哪些标签取消，`[]` 为不可取消，`['*']` 为全部 |
| `segments[].cancel.on` | 仅在 `hit` / `block` 后可取消时配置 |
| `segments[].hits` | 攻击判定，`[from, to)` 半开区间 |
| `segments[].invuln` | 完全无敌 |
| `segments[].armor` | 霸体可吸收次数 |
| `segments[].vel` | 帧段内速度，`vx` 沿朝向 |
| `anim` | 精灵帧序列，省略则占位渲染 |

KO 由三个动作接力：`ko`（腾空，保持 `death_0`）→ `ko_land`（落地保持 `death_1`，停 10 帧后小回弹并向后位移）→ `ko_down`（循环保持 `death_1`）。回弹与后移由 `segments[].vel` 驱动，落地动作的 `anim` 只有一帧，因此动画不会被推进。

修改后运行：

```bash
npm run test
npm run validate:sprites
```

开发环境下启动时会自动执行动作语义校验，数据非法会直接阻止游戏启动。

---

## 7. 项目结构

```text
qcoderpj/
├─ docs/
│  └─ 开发方案.md
├─ public/sprites/            # 精灵图集（JSON + PNG）
├─ src/
│  ├─ main.ts
│  ├─ App.vue
│  ├─ game/
│  │  ├─ core/                # 纯 TS 内核，禁止 import 渲染/Vue
│  │  ├─ data/                # 动作注册与语义校验
│  │  ├─ characters/          # 角色动作数据
│  │  ├─ render/              # Canvas 2D 渲染、相机、图集
│  │  └─ index.ts
│  ├─ components/             # GameCanvas / Hud / PauseMenu / MatchOverlay / StartMenu
│  └─ styles/
├─ scripts/                   # 图集校验与动画模板生成
├─ tests/                     # Vitest 单元测试
└─ README.md
```

分层约束：

- `src/game/core` 与角色动作数据不得引用 Canvas、Vue 或 DOM。
- 渲染层只读角色状态，不得修改逻辑。
- 游戏实例不放入 Vue 响应式系统，UI 只接收节流快照。

---

## 8. 测试

```bash
npm run test          # 单次运行
npm run test:watch    # 监听模式
```

当前覆盖：

| 测试文件 | 覆盖内容 |
|---|---|
| `tests/cancel.spec.ts` | 取消窗口边界、同招不可自取消、`on: ['hit']`、通配取消、受击不可打断 |
| `tests/hit.spec.ts` | 命中扣血、强切受击、顿帧、命中去重、格挡（左右侧判定、远程出招原地格挡、削减伤害）、无敌帧 |
| `tests/heavy.spec.ts` | 重攻击/重踢命中、空中重踢前冲与落地衔接、空中重踢大击退与格挡击退、空中不可出地面重攻击 |
| `tests/validate.spec.ts` | 帧段空隙、覆盖完整、id 重复、判定越界、引用缺失、标签白名单 |
| `tests/determinism.spec.ts` | 同一输入脚本两次运行哈希一致，不同脚本哈希不同 |
| `tests/ai.spec.ts` | 单人 AI：远距离接近、对静止玩家造成伤害、同种子状态一致 |
| `tests/ko.spec.ts` | KO：腾空→落地回弹后移→躺地保持，倒地后不可再被命中打断 |

Headless 回归可复用内核 API：

```ts
import { Game, runHeadless } from './src/game/core/game';
import { createGameConfig } from './src/game/data/index';

const game = new Game(createGameConfig());
const hashes = runHeadless(game, script, 300);
```

内核禁止使用 `Math.random`、`Date.now`、DOM 与异步时序依赖。

---

## 9. 常见问题

**启动后提示"缺失帧"**

尚未放置图集或动作引用了不存在的帧。角色会走占位剪影，逻辑不受影响。补齐 `public/sprites/` 后刷新页面即可。

**P2 攻击没有反应**

P2 的跳跃键绑定为小键盘 `0`，攻击键绑定为小键盘 `1` / `2` / `4` / `5`。无小键盘设备可通过修改
`src/components/GameCanvas.vue` 中 `readP2Input()` 的按键映射调整。

**端口 5173 被占用**

```bash
npm run dev -- --port 5174
```

**单帧步进如何使用**

按 `P` 暂停，再反复按 `O` 逐帧推进；未暂停时按 `O` 会自动先暂停。帧号可在 HUD 与调试帧条查看。

**如何确认判定与表现是否对齐**

按 `B` 打开判定框，结合脚底蓝色十字检查 pivot 是否与逻辑原点重合。以判定框为准调整 `HitDef.box`，不要通过移动精灵修正判定。

---

## 另一款游戏演示

![另一款游戏演示](docs/media/demo-3d.gif)

[观看完整视频](docs/media/demo-3d.mp4)