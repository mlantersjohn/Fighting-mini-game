/** 动作唯一标识，按 id 查找动作 */
export type ActionId = string;

/** 动作标签，支持点分层级，如 attack.light */
export type Tag = string;

/** 最近一次接触结果：空挥 / 命中 / 格挡 */
export type HitZone = 'whiff' | 'hit' | 'block';

/** 一次命中的表现层事件，供渲染层生成特效，不参与逻辑哈希 */
export interface HitEvent {
  /** 命中发生的全局帧号 */
  frame: number;
  /** 攻击方索引 */
  attacker: PlayerId;
  /** 受击方索引 */
  defender: PlayerId;
  /** 接触结果，空挥不会产生事件 */
  zone: 'hit' | 'block';
  /** 本次实际造成的伤害，格挡时为削减伤害 */
  damage: number;
  /** 命中点世界坐标，取攻击框与受击框的交集中心 */
  point: Vec2;
  /** 受击方朝向，用于火花偏向 */
  facing: Facing;
}

/** 朝向：1 面向右，-1 面向左 */
export type Facing = 1 | -1;

/** 玩家索引：0 为 P1，1 为 P2 */
export type PlayerId = 0 | 1;

/** 二维向量，y 轴向上 */
export interface Vec2 {
  /** 水平分量 */
  x: number;
  /** 垂直分量 */
  y: number;
}

/** 轴对齐矩形，坐标为矩形左下角 */
export interface Box2 {
  /** 左下角 x */
  x: number;
  /** 左下角 y */
  y: number;
  /** 宽度 */
  w: number;
  /** 高度 */
  h: number;
}

/** 精灵动画引用，帧名由角色图集提供 */
export interface AnimRef {
  /** 图集帧名，按播放顺序 */
  frames: string[];
  /** 动画帧率，默认 60，与逻辑帧 1:1 */
  fps?: number;
}

/** 帧段取消规则 */
export interface CancelRule {
  /** 允许取消进来的动作标签；空数组表示不可取消 */
  tags: Tag[];
  /** 允许取消的接触结果；省略表示三种结果都允许 */
  on?: HitZone[];
}

/** 攻击判定定义 */
export interface HitDef {
  /** 动作内唯一 id，用于单次挥击去重 */
  id: string;
  /** 活跃起始帧（含） */
  from: number;
  /** 活跃结束帧（不含） */
  to: number;
  /** 本地攻击框 */
  box: Box2;
  /** 命中伤害 */
  damage: number;
  /** 命中时受击方强切动作 */
  hitstun: ActionId;
  /** 格挡时受击方强切动作 */
  blockstun: ActionId;
  /** 顿帧 [攻击方, 受击方] */
  hitstop: [attacker: number, defender: number];
  /** 水平击退速度，沿受击方向 */
  pushback: number;
  /** 格挡时的水平击退速度，省略则与 pushback 相同 */
  blockPushback?: number;
  /** 攻击方自身后退冲量，px/s，沿背离对手方向 */
  selfPushback: number;
  /** 浮空初速度，向上为正 */
  launch?: number;
  /** 同帧命中优先级 */
  priority: number;
}

/** 动作时间轴上的连续帧段 */
export interface Segment {
  /** 起始帧（含） */
  from: number;
  /** 结束帧（不含） */
  to: number;
  /** 本段允许的取消规则 */
  cancel: CancelRule;
  /** 本段内生效的攻击判定 */
  hits?: HitDef[];
  /** 完全无敌 */
  invuln?: boolean;
  /** 霸体可吸收次数 */
  armor?: number;
  /** 段内速度，vx 沿朝向，vy 向上 */
  vel?: { vx: number; vy?: number };
}

/** 逐帧根位移 */
export interface RootMotionKey {
  /** 生效的动作帧号 */
  frame: number;
  /** 沿朝向的水平位移 */
  dx: number;
  /** 垂直位移，向上为正 */
  dy: number;
}

/** 静态动作定义 */
export interface ActionDef {
  /** 唯一键 */
  id: ActionId;
  /** 逻辑总帧数（权威值） */
  frames: number;
  /** 动作类型标签 */
  tags: Tag[];
  /** 是否循环播放（idle / walk） */
  loop?: boolean;
  /** 是否为可格挡动作 */
  guard?: boolean;
  /** 是否允许空中起手，默认 false */
  airOk?: boolean;
  /** 落地即结束 */
  endsOnLand?: boolean;
  /** 落地后自动切入的动作 id */
  onLand?: ActionId;
  /** 起手垂直初速度，px/s */
  jumpVelocity?: number;
  /** 起跳前贴地预备帧数，省略或 0 表示立即离地 */
  prejumpFrames?: number;
  /** 精灵纵向绘制偏移（源像素），正值把精灵在屏幕上抬高，用于对齐不同动作的裁切基准 */
  animOffsetY?: number;
  /** 帧段，需覆盖 [0, frames) */
  segments: Segment[];
  /** 覆盖默认受击框 */
  hurtboxes?: Box2[];
  /** 精灵动画，省略时使用占位渲染 */
  anim?: AnimRef;
  /** 逐帧位移 */
  rootMotion?: RootMotionKey[];
  /** 固定距离前冲，冲完前冻结垂直方向与水平速度；省略表示不启用 */
  dash?: { distance: number; speed: number };
}

/** 运行时动作实例 */
export interface ActionInstance {
  /** 指向静态定义 */
  def: ActionDef;
  /** 当前动作帧号，从 0 开始 */
  frame: number;
  /** 起手时的全局帧号 */
  startedAt: number;
  /** 已命中的 HitDef.id 集合 */
  hitDone: Set<string>;
  /** 最近一次接触结果 */
  lastHitZone: HitZone;
  /** 剩余霸体次数 */
  armorLeft: number;
  /** 是否已触发起跳垂直初速度 */
  launched: boolean;
  /** 是否由系统强制切入 */
  forced: boolean;
  /** 剩余前冲距离，px */
  dashLeft: number;
}

/** 单帧原始输入 */
export interface RawInput {
  /** 左方向 */
  left: boolean;
  /** 右方向 */
  right: boolean;
  /** 跳跃方向 */
  up: boolean;
  /** 疾跑 */
  run: boolean;
  /** 轻拳 */
  lightPunch: boolean;
  /** 轻脚 */
  lightKick: boolean;
  /** 重攻击 */
  heavyAttack: boolean;
  /** 重踢 */
  heavyKick: boolean;
}

/** 输入缓冲中的一次按键沿 */
export interface BufferedPress {
  /** 压入时的全局帧号 */
  frame: number;
  /** 攻击槽位，消费时按当时离地状态解析成具体动作 */
  slot: 'lightPunch' | 'lightKick' | 'heavyAttack' | 'heavyKick';
  /** 候选优先级，数值越大越先尝试 */
  priority: number;
}

/** 角色输入缓冲 */
export interface InputBuffer {
  /** 按键沿候选，按优先级降序保存 */
  presses: BufferedPress[];
  /** 跳跃按键沿发生的全局帧号，null 表示没有待消费的跳跃沿 */
  jumpFrame: number | null;
}

/** 角色运行时状态 */
export interface Actor {
  /** 玩家索引 */
  id: PlayerId;
  /** 朝向 */
  facing: Facing;
  /** 世界坐标，原点为脚底中心 */
  pos: Vec2;
  /** 世界速度，px/s */
  vel: Vec2;
  /** 当前血量 */
  hp: number;
  /** 最大血量 */
  maxHp: number;
  /** 是否在地面 */
  grounded: boolean;
  /** 当前动作实例，null 表示空闲 */
  action: ActionInstance | null;
  /** 顿帧剩余帧数 */
  hitstop: number;
  /** 输入缓冲 */
  input: InputBuffer;
  /** 当前连段数 */
  combo: number;
  /** 连段保持剩余帧 */
  comboWindow: number;
  /** 绑定的精灵图集 id */
  spriteAtlasId: string | null;
  /** 精灵亮度系数，1 为原色 */
  spriteTint: number;
  /** 上一帧原始输入，用于按键沿与格挡判定 */
  lastRawInput: RawInput;
}

/** 角色动作映射，把按键与基础动作 id 关联 */
export interface MoveMapping {
  /** 待机动作 */
  idle: ActionId;
  /** 前走动作 */
  walkForward: ActionId;
  /** 后走动作 */
  walkBackward: ActionId;
  /** 后退格挡动作，按住后方向且对手处于攻击动作时使用 */
  guard: ActionId;
  /** 疾跑动作 */
  runForward: ActionId;
  /** 跳跃动作 */
  jump: ActionId;
  /** 地面轻拳动作 */
  lightPunch: ActionId;
  /** 空中轻拳动作 */
  airLightPunch: ActionId;
  /** 地面轻脚动作 */
  lightKick: ActionId;
  /** 空中轻脚动作 */
  airLightKick: ActionId;
  /** 重攻击动作，仅地面可用 */
  heavyAttack: ActionId;
  /** 地面重踢动作 */
  heavyKick: ActionId;
  /** 空中重踢动作 */
  airHeavyKick: ActionId;
}

/** 单个角色的配置 */
export interface CharacterSetup {
  /** 角色名称 */
  name: string;
  /** 精灵图集 id */
  atlasId: string | null;
  /** 精灵亮度系数，1 为原色，小于 1 整体压暗，用于同角色 2P 换色 */
  tint?: number;
  /** 按键动作映射 */
  moves: MoveMapping;
}

/** 游戏启动配置 */
export interface GameConfig {
  /** 动作注册数据 */
  actions: ActionDef[];
  /** 双角色配置，省略时使用默认映射 */
  characters?: [CharacterSetup, CharacterSetup];
  /** 最大血量，默认取常量 */
  maxHp?: number;
  /** 双方初始间距，默认取常量 */
  spawnDistance?: number;
}

/** 动作查找函数 */
export type ActionLookup = (id: ActionId) => ActionDef;

/** 单个角色的 UI 快照 */
export interface ActorSnapshot {
  /** 玩家索引 */
  id: PlayerId;
  /** 当前血量 */
  hp: number;
  /** 最大血量 */
  maxHp: number;
  /** 当前动作 id */
  actionId: ActionId | null;
  /** 当前动作帧号 */
  actionFrame: number;
  /** 当前动作总帧数 */
  actionFrames: number;
  /** 顿帧剩余 */
  hitstop: number;
  /** 连段数 */
  combo: number;
  /** 最近接触结果 */
  lastHitZone: HitZone;
}

/** UI 只读快照 */
export interface UiSnapshot {
  /** 全局帧号 */
  frame: number;
  /** 是否暂停 */
  paused: boolean;
  /** 双角色状态 */
  actors: ActorSnapshot[];
  /** 调试开关与资源缺失清单 */
  debug: {
    /** 显示攻击框 */
    showHitboxes: boolean;
    /** 显示受击框 */
    showHurtboxes: boolean;
    /** 缺失精灵帧清单 */
    missingSprites: string[];
  };
}
