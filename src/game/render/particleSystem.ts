import type { Vec2 } from '../core/types';
import type { Camera } from './camera';

/** RGB 颜色分量，0~255 */
export interface Rgb {
  /** 红 */
  r: number;
  /** 绿 */
  g: number;
  /** 蓝 */
  b: number;
}

/** 粒子绘制方式 */
export type ParticleRender = 'glow' | 'streak' | 'shard' | 'ring' | 'star' | 'slash';

/** 点状发射 */
export interface PointShape {
  /** 形状标记 */
  kind: 'point';
}

/** 圆盘发射 */
export interface DiscShape {
  /** 形状标记 */
  kind: 'disc';
  /** 圆盘半径，设计像素 */
  radius: number;
}

/** 椭圆弧发射，角度按世界坐标（y 轴向上）的弧度制 */
export interface ArcShape {
  /** 形状标记 */
  kind: 'arc';
  /** 水平半径，设计像素 */
  radiusX: number;
  /** 垂直半径，设计像素 */
  radiusY: number;
  /** 起始角，弧度 */
  from: number;
  /** 结束角，弧度 */
  to: number;
}

/** 发射形状 */
export type EmitShape = PointShape | DiscShape | ArcShape;

/** 发射器定义：一帧爆发里所有粒子的模块参数 */
export interface EmitterDef {
  /** 单次爆发粒子数范围 */
  count: [number, number];
  /** 发射形状 */
  shape: EmitShape;
  /** 初速度范围，px/s */
  speed: [number, number];
  /** 运动方向范围，弧度；弧形发射时作为切向偏转范围 */
  angle: [number, number];
  /** 生命周期范围，秒 */
  life: [number, number];
  /** 重力加速度，px/s²，向上为正 */
  gravity: number;
  /** 速度阻尼系数，每秒越大衰减越快 */
  drag: number;
  /** 起始与结束尺寸，设计像素 */
  size: [number, number];
  /** 尺寸随机倍率范围 */
  sizeJitter: [number, number];
  /** 初始旋转角范围，弧度 */
  rotation: [number, number];
  /** 旋转角速度范围，弧度/秒 */
  spin: [number, number];
  /** 星芒尖角数量，仅 star 渲染使用 */
  spikes: number;
  /** 椭圆纵向比例，仅 slash 渲染使用 */
  aspect: number;
  /** 弧线张开角，仅 slash 渲染使用 */
  span: number;
  /** 起始与结束颜色 */
  color: [Rgb, Rgb];
  /** 起始与结束透明度 */
  alpha: [number, number];
  /** 绘制方式 */
  render: ParticleRender;
}

/** 一套特效预设，可组合多个发射器 */
export interface EffectPreset {
  /** 同时爆发的发射器列表 */
  emitters: EmitterDef[];
}

/** 发射参数 */
export interface EmitOptions {
  /** 发射原点，世界坐标 */
  origin: Vec2;
  /** 随机种子 */
  seed: number;
  /** 朝向，1 右 -1 左，用于镜像弧形与斩击 */
  facing: 1 | -1;
  /** 覆盖发射形状，用于跟随攻击框的轨迹 */
  shape?: EmitShape;
  /** 弧形发射时是否沿切线取速度方向，false 表示沿发射器统一方向，默认 true */
  tangent?: boolean;
}

/** 单颗粒子的运行时状态 */
interface Particle {
  /** 世界 x */
  x: number;
  /** 世界 y，向上为正 */
  y: number;
  /** 水平速度，px/s */
  vx: number;
  /** 垂直速度，px/s */
  vy: number;
  /** 已存活秒数 */
  age: number;
  /** 总寿命秒数 */
  life: number;
  /** 尺寸随机倍率 */
  scale: number;
  /** 重力加速度，px/s² */
  gravity: number;
  /** 速度阻尼系数 */
  drag: number;
  /** 当前旋转角，弧度 */
  rotation: number;
  /** 旋转角速度，弧度/秒 */
  spin: number;
  /** 星芒尖角数量 */
  spikes: number;
  /** 椭圆纵向比例 */
  aspect: number;
  /** 弧线张开角 */
  span: number;
  /** 发射朝向，用于镜像绘制 */
  facing: 1 | -1;
  /** 起始尺寸，设计像素 */
  sizeFrom: number;
  /** 结束尺寸，设计像素 */
  sizeTo: number;
  /** 起始颜色 */
  colorFrom: Rgb;
  /** 结束颜色 */
  colorTo: Rgb;
  /** 起始透明度 */
  alphaFrom: number;
  /** 结束透明度 */
  alphaTo: number;
  /** 绘制方式 */
  render: ParticleRender;
}

/** 发射形状采样结果 */
interface ShapeSample {
  /** 相对原点的本地 x */
  x: number;
  /** 相对原点的本地 y，向上为正 */
  y: number;
  /** 弧线切向角，null 表示使用发射器统一方向 */
  tangent: number | null;
}

/** 粒子池上限，超出后不再生成，避免长时间堆积 */
const MAX_PARTICLES = 600;

/**
 * 创建基于种子的伪随机函数，保证同一特效每次生成外观一致
 * @param seed 初始种子
 */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 在区间内取随机值
 * @param random 随机函数
 * @param range 上下限
 */
function pickRange(random: () => number, range: [number, number]): number {
  return range[0] + (range[1] - range[0]) * random();
}

/**
 * 按发射形状采样一个本地位置与弧线切向角
 * @param shape 发射形状
 * @param random 随机函数
 */
function sampleShape(shape: EmitShape, random: () => number): ShapeSample {
  if (shape.kind === 'disc') {
    /** 圆盘内均匀分布的极角 */
    const angle = random() * Math.PI * 2;
    /** 开方保证面积均匀，半径不向圆心聚拢 */
    const radius = Math.sqrt(random()) * shape.radius;
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      tangent: null,
    };
  }

  if (shape.kind === 'arc') {
    /** 参数 t 决定沿椭圆弧的位置 */
    const t = random();
    /** 当前采样角 */
    const angle = shape.from + (shape.to - shape.from) * t;
    return {
      x: Math.cos(angle) * shape.radiusX,
      y: Math.sin(angle) * shape.radiusY,
      tangent: Math.atan2(
        Math.cos(angle) * shape.radiusY,
        -Math.sin(angle) * shape.radiusX,
      ),
    };
  }

  return { x: 0, y: 0, tangent: null };
}

/**
 * 把颜色分量转成 canvas 可用的 rgba 字符串
 * @param from 起始颜色
 * @param to 结束颜色
 * @param t 插值进度 0~1
 * @param alpha 透明度
 */
function cssColor(from: Rgb, to: Rgb, t: number, alpha: number): string {
  /** 插值后的红 */
  const r = Math.round(from.r + (to.r - from.r) * t);
  /** 插值后的绿 */
  const g = Math.round(from.g + (to.g - from.g) * t);
  /** 插值后的蓝 */
  const b = Math.round(from.b + (to.b - from.b) * t);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * 把白色热芯叠到颜色上，形成亮边包暗芯的锐利质感
 * @param alpha 热芯透明度
 */
function hotCore(alpha: number): string {
  return `rgba(255, 255, 255, ${Math.min(1, alpha)})`;
}

/**
 * 画一个多尖星形路径
 * @param ctx 画布上下文
 * @param cx 中心屏幕 x
 * @param cy 中心屏幕 y
 * @param outer 外半径
 * @param inner 内半径
 * @param rotation 旋转角，弧度
 * @param spikes 尖角数量
 */
function starPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  rotation: number,
  spikes: number,
): void {
  /** 顶点总数，长短交替 */
  const points = spikes * 2;
  ctx.beginPath();
  for (let i = 0; i < points; i += 1) {
    /** 当前顶点的半径 */
    const radius = i % 2 === 0 ? outer : inner;
    /** 当前顶点的角度 */
    const angle = rotation + (i / points) * Math.PI * 2;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
}

/** 简易 Niagara 风格粒子系统：发射器生成、模块模拟、程序化渲染 */
export class ParticleSystem {
  /** 活跃粒子列表，按写入下标压缩回收 */
  private particles: Particle[] = [];

  /**
   * 发射一次粒子爆发
   * @param def 发射器定义
   * @param options 发射参数
   */
  emit(def: EmitterDef, options: EmitOptions): void {
    if (this.particles.length >= MAX_PARTICLES) {
      return;
    }

    const random = createRandom(options.seed);
    /** 本次使用的发射形状 */
    const shape = options.shape ?? def.shape;
    /** 本次爆发的粒子数 */
    const count = Math.round(pickRange(random, def.count));
    for (let i = 0; i < count; i += 1) {
      const sample = sampleShape(shape, random);
      /** 是否沿弧线切向取速度方向 */
      const tangentMode = options.tangent ?? true;
      /** 当前粒子速度方向，弧度 */
      let angle = pickRange(random, def.angle);
      if (tangentMode && sample.tangent !== null) {
        /** 镜像后的切向速度方向 */
        const tangentX = Math.cos(sample.tangent) * options.facing;
        const tangentY = Math.sin(sample.tangent);
        angle = Math.atan2(tangentY, tangentX) + pickRange(random, def.angle);
      } else if (options.facing === -1) {
        angle = Math.PI - angle;
      }

      /** 当前粒子初速度，px/s */
      const speed = pickRange(random, def.speed);
      this.particles.push({
        x: options.origin.x + sample.x * options.facing,
        y: options.origin.y + sample.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        life: pickRange(random, def.life),
        scale: pickRange(random, def.sizeJitter),
        gravity: def.gravity,
        drag: def.drag,
        rotation: pickRange(random, def.rotation),
        spin: pickRange(random, def.spin),
        spikes: def.spikes,
        aspect: def.aspect,
        span: def.span,
        facing: options.facing,
        sizeFrom: def.size[0],
        sizeTo: def.size[1],
        colorFrom: def.color[0],
        colorTo: def.color[1],
        alphaFrom: def.alpha[0],
        alphaTo: def.alpha[1],
        render: def.render,
      });
    }
  }

  /**
   * 发射整套特效预设，各发射器使用不同随机序列
   * @param preset 特效预设
   * @param options 发射参数
   */
  emitPreset(preset: EffectPreset, options: EmitOptions): void {
    for (let i = 0; i < preset.emitters.length; i += 1) {
      /** 每个发射器的派生种子，避免参数序列重合 */
      const emitterSeed = options.seed + i * 0x9e3779b9;
      this.emit(preset.emitters[i], { ...options, seed: emitterSeed });
    }
  }

  /**
   * 按固定步长推进所有粒子
   * @param deltaSeconds 步长秒数
   */
  update(deltaSeconds: number): void {
    const particles = this.particles;
    let write = 0;
    for (let read = 0; read < particles.length; read += 1) {
      const particle = particles[read];
      particle.age += deltaSeconds;
      if (particle.age >= particle.life) {
        continue;
      }

      /** 本步的阻尼衰减系数 */
      const damping = Math.exp(-particle.drag * deltaSeconds);
      particle.vx *= damping;
      particle.vy *= damping;
      particle.vy += particle.gravity * deltaSeconds;
      particle.x += particle.vx * deltaSeconds;
      particle.y += particle.vy * deltaSeconds;
      particle.rotation += particle.spin * deltaSeconds;

      particles[write] = particle;
      write += 1;
    }
    particles.length = write;
  }

  /**
   * 程序化绘制所有粒子，使用叠加混合
   * @param ctx 画布上下文，已设置设计像素变换
   * @param camera 相机
   */
  draw(ctx: CanvasRenderingContext2D, camera: Camera): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const particle of this.particles) {
      this.drawParticle(ctx, particle, camera);
    }
    ctx.restore();
  }

  /** 清空所有粒子 */
  clear(): void {
    this.particles.length = 0;
  }

  /**
   * 绘制单颗粒子，按渲染方式选择程序化形状
   * @param ctx 画布上下文
   * @param particle 粒子状态
   * @param camera 相机
   */
  private drawParticle(
    ctx: CanvasRenderingContext2D,
    particle: Particle,
    camera: Camera,
  ): void {
    /** 生命周期进度 0~1 */
    const t = particle.age / particle.life;
    /** 当前透明度 */
    const alpha = particle.alphaFrom + (particle.alphaTo - particle.alphaFrom) * t;
    if (alpha <= 0.005) {
      return;
    }

    /** 当前尺寸，设计像素 */
    const size = (particle.sizeFrom + (particle.sizeTo - particle.sizeFrom) * t)
      * particle.scale;
    if (size <= 0.1) {
      return;
    }

    const zoom = camera.zoom;
    /** 屏幕 x */
    const sx = camera.screenX(particle.x);
    /** 屏幕 y */
    const sy = camera.screenY(particle.y);
    /** 当前颜色 */
    const color = cssColor(particle.colorFrom, particle.colorTo, t, alpha);

    if (particle.render === 'glow') {
      /** 光晕半径 */
      const radius = Math.max(1, size * zoom);
      const gradient = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
      gradient.addColorStop(0, color);
      gradient.addColorStop(0.3, cssColor(particle.colorFrom, particle.colorTo, t, alpha * 0.4));
      gradient.addColorStop(1, cssColor(particle.colorFrom, particle.colorTo, t, 0));
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (particle.render === 'star') {
      /** 星芒外半径 */
      const outer = Math.max(2, size * zoom);
      /** 星芒内半径 */
      const inner = outer * 0.28;

      // 彩色外轮廓
      ctx.fillStyle = color;
      starPath(ctx, sx, sy, outer, inner, particle.rotation, particle.spikes);
      ctx.fill();

      // 白色内核，反向旋转形成交错星
      ctx.fillStyle = hotCore(alpha * 0.92);
      starPath(
        ctx,
        sx,
        sy,
        outer * 0.5,
        inner * 0.5,
        particle.rotation + Math.PI / particle.spikes,
        particle.spikes,
      );
      ctx.fill();

      // 中心高亮
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1, outer * 0.13), 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (particle.render === 'slash') {
      this.drawSlash(ctx, particle, sx, sy, size, alpha, color, zoom);
      return;
    }

    /** 屏幕速度长度，用于方向性粒子 */
    const speed = Math.hypot(particle.vx, particle.vy);
    /** 屏幕运动方向的 x 分量 */
    const dirX = speed > 0.01 ? particle.vx / speed : 1;
    /** 屏幕运动方向的 y 分量，注意世界 y 向上 */
    const dirY = speed > 0.01 ? -particle.vy / speed : 0;

    if (particle.render === 'streak') {
      /** 拖尾长度，设计像素 */
      const length = Math.max(2, size * 1.4 * zoom);
      /** 拖尾宽度，设计像素 */
      const width = Math.max(1, size * 0.16 * zoom);
      const endX = sx - dirX * length;
      const endY = sy - dirY * length;

      // 彩色外层
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // 白色热芯
      ctx.strokeStyle = hotCore(alpha * 0.55);
      ctx.lineWidth = Math.max(0.7, width * 0.32);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      return;
    }

    if (particle.render === 'shard') {
      /** 碎片半长 */
      const halfLength = Math.max(1.5, size * 0.7 * zoom);
      /** 碎片半宽 */
      const halfWidth = Math.max(0.8, size * 0.24 * zoom);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(sx + dirX * halfLength, sy + dirY * halfLength);
      ctx.lineTo(sx - dirX * halfLength - dirY * halfWidth, sy - dirY * halfLength + dirX * halfWidth);
      ctx.lineTo(sx - dirX * halfLength + dirY * halfWidth, sy - dirY * halfLength - dirX * halfWidth);
      ctx.closePath();
      ctx.fill();
      return;
    }

    /** 冲击环半径 */
    const radius = Math.max(1, size * zoom);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.8, (1 - t) * 4 * zoom + 0.4);
    ctx.beginPath();
    ctx.ellipse(sx, sy, radius, radius * 0.86, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 白色细环叠加，让轮廓更锐利
    ctx.strokeStyle = hotCore(alpha * 0.5);
    ctx.lineWidth = Math.max(0.6, (1 - t) * 1.2 * zoom + 0.3);
    ctx.beginPath();
    ctx.ellipse(sx, sy, radius, radius * 0.86, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  /**
   * 绘制斩击弧带：实心渐细的风片，彩色外层 + 白色热芯
   * @param ctx 画布上下文
   * @param particle 粒子状态
   * @param sx 中心屏幕 x
   * @param sy 中心屏幕 y
   * @param size 当前半径，设计像素
   * @param alpha 当前透明度
   * @param color 当前颜色
   * @param zoom 相机倍率
   */
  private drawSlash(
    ctx: CanvasRenderingContext2D,
    particle: Particle,
    sx: number,
    sy: number,
    size: number,
    alpha: number,
    color: string,
    zoom: number,
  ): void {
    /** 水平半径，屏幕像素 */
    const radiusX = Math.max(2, size * zoom);
    /** 垂直半径，屏幕像素 */
    const radiusY = Math.max(2, radiusX * particle.aspect);
    /** 起始角，居中展开 */
    const start = -particle.span / 2;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(particle.facing, 1);
    ctx.rotate(particle.rotation);

    // 彩色风片
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    this.fillCrescent(ctx, radiusX, radiusY, start, particle.span, 0.24);

    // 白色热芯风片
    ctx.fillStyle = hotCore(alpha * 0.8);
    ctx.globalAlpha = 1;
    this.fillCrescent(
      ctx,
      radiusX * 0.99,
      radiusY * 0.99,
      start + 0.07,
      particle.span - 0.14,
      0.08,
    );
    ctx.restore();
  }

  /**
   * 填充一条两端收尖的椭圆弧带
   * @param ctx 画布上下文
   * @param radiusX 椭圆水平半径，屏幕像素
   * @param radiusY 椭圆垂直半径，屏幕像素
   * @param start 起始角，弧度
   * @param span 张开角，弧度
   * @param thickness 中段厚度占半径比例
   */
  private fillCrescent(
    ctx: CanvasRenderingContext2D,
    radiusX: number,
    radiusY: number,
    start: number,
    span: number,
    thickness: number,
  ): void {
    /** 弧带采样段数 */
    const steps = 18;
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      /** 沿弧进度 0~1 */
      const t = i / steps;
      /** 当前角度 */
      const angle = start + span * t;
      ctx.lineTo(Math.cos(angle) * radiusX, Math.sin(angle) * radiusY);
    }
    for (let i = steps; i >= 0; i -= 1) {
      /** 沿弧进度 0~1 */
      const t = i / steps;
      /** 当前角度 */
      const angle = start + span * t;
      /** 两端为 0、中间最厚的收缩比例 */
      const inset = 1 - thickness * Math.sin(Math.PI * t);
      ctx.lineTo(Math.cos(angle) * radiusX * inset, Math.sin(angle) * radiusY * inset);
    }
    ctx.closePath();
    ctx.fill();
  }

  }