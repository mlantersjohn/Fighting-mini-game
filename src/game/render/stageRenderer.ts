import {
  CAMERA_EDGE_OVERSCAN,
  DESIGN_HEIGHT,
  GROUND_SCREEN_Y,
  STAGE_HALF_WIDTH,
  STEP_SECONDS,
  VIEW_ZOOM,
} from '../core/constants';
import type { Camera } from './camera';
import {
  createStageArt,
  STAGE_PARALLAX,
  STAGE_SEED,
  type NeonSign,
  type StageArt,
  type StormSpec,
  type StrikeSpec,
} from './stageArt';

/** 闪电亮度包络，逐帧衰减 */
const STRIKE_ENVELOPE: readonly number[] = [1, 0.5, 0.9, 0.35, 0.12, 0.02, 0.25, 0.06, 0];

/** 地面倒影的竖向长度，设计像素 */
const REFLECTION_HEIGHT = 92;

/** 闪电颜色，rgba 三元组文本 */
const BOLT_RGB = '214, 232, 255';

/** 环境微尘数量 */
const AMBIENT_MOTE_COUNT = 40;

/** 环境微尘的外观与漂移参数 */
interface AmbientMote {
  /** 横向基准位置，0~1 */
  x: number;
  /** 纵向基准位置，0~1 */
  y: number;
  /** 绘制半径，设计像素 */
  size: number;
  /** 水平漂移速度，px/s */
  vx: number;
  /** 向上漂浮速度，px/s */
  vy: number;
  /** 横向摆动幅度，设计像素 */
  sway: number;
  /** 摆动角速度，弧度/帧 */
  swayRate: number;
  /** 明暗闪烁角速度，弧度/帧 */
  twinkleRate: number;
  /** 相位偏移，弧度 */
  phase: number;
  /** 峰值不透明度 */
  alpha: number;
  /** 是否为暖色微光 */
  warm: boolean;
}

/**
 * 按固定种子生成环境微尘，保证同一种子下外观稳定
 * @param seed 随机种子
 */
function createAmbientMotes(seed: number): AmbientMote[] {
  /** 伪随机内部状态 */
  let state = seed >>> 0;
  /** 取值范围 0~1 的确定性随机数 */
  const random = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  /** 生成结果 */
  const motes: AmbientMote[] = [];
  for (let i = 0; i < AMBIENT_MOTE_COUNT; i += 1) {
    motes.push({
      x: random(),
      y: 0.16 + random() * 0.68,
      size: 1 + random() * 1.8,
      vx: (random() * 2 - 1) * 7,
      vy: 3 + random() * 8,
      sway: 6 + random() * 14,
      swayRate: 0.008 + random() * 0.014,
      twinkleRate: 0.02 + random() * 0.03,
      phase: random() * Math.PI * 2,
      alpha: 0.08 + random() * 0.13,
      warm: random() < 0.6,
    });
  }
  return motes;
}

/**
 * 取模并归一到非负数
 * @param value 输入值
 * @param period 周期
 */
function mod(value: number, period: number): number {
  return ((value % period) + period) % period;
}

/**
 * 求二次贝塞尔曲线在参数 t 处的 y
 * @param t 曲线参数 0~1
 * @param y0 起点 y
 * @param y1 控制点 y
 * @param y2 终点 y
 */
function quadY(t: number, y0: number, y1: number, y2: number): number {
  return (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * y1 + t * t * y2;
}

/**
 * 求某一分层画布的屏幕左上角 x
 * @param designWidth 设计宽度
 * @param camera 相机
 * @param layerWidth 分层画布宽度
 * @param parallax 视差系数
 */
function layerLeft(
  designWidth: number,
  camera: Camera,
  layerWidth: number,
  parallax: number,
): number {
  return (designWidth - layerWidth) / 2 - camera.centerX * VIEW_ZOOM * parallax;
}

/**
 * 按视差绘制一层静态画布
 * @param ctx 目标画布上下文
 * @param image 分层画布
 * @param designWidth 设计宽度
 * @param camera 相机
 * @param parallax 视差系数
 */
function drawLayer(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  designWidth: number,
  camera: Camera,
  parallax: number,
): void {
  /** 图层左上角屏幕 x */
  const x = layerLeft(designWidth, camera, image.width, parallax);
  ctx.drawImage(image, x, 0);
}

/**
 * 求当前帧的闪电强度与正在放电的那一次
 * @param storm 雷暴参数
 * @param frame 逻辑帧号
 */
function flashAt(
  storm: StormSpec,
  frame: number,
): { strike: StrikeSpec | null; strength: number } {
  /** 周期内的帧号 */
  const cycleFrame = frame % storm.cycle;
  /** 当前最强闪电 */
  let strike: StrikeSpec | null = null;
  /** 当前最强强度 */
  let strength = 0;
  for (const item of storm.strikes) {
    /** 距该闪电起始的帧差 */
    const delta = cycleFrame - item.frame;
    if (delta < 0 || delta >= STRIKE_ENVELOPE.length) {
      continue;
    }
    /** 该闪电在当前帧的强度 */
    const value = item.strength * STRIKE_ENVELOPE[delta];
    if (value > strength) {
      strength = value;
      strike = item;
    }
  }
  return { strike, strength };
}

/** 雨夜霓虹街区的程序化舞台渲染器 */
export class StageRenderer {
  /** 已生成的舞台资源，设计宽度变化时重建 */
  private art: StageArt | null = null;

  /** 当前资源对应的设计宽度，-1 表示尚未生成 */
  private artWidth = -1;

  /** 舞台随机种子 */
  private readonly seed: number;

  /** 环境微尘，构造时按种子一次性生成 */
  private readonly motes: AmbientMote[];

  /**
   * 创建程序化舞台渲染器
   * @param seed 舞台随机种子
   */
  constructor(seed: number = STAGE_SEED) {
    this.seed = seed;
    this.motes = createAmbientMotes(seed + 977);
  }

  /**
   * 绘制角色之下的全部背景层：天空、城市、街面、地面与雨
   * @param ctx 目标画布上下文
   * @param camera 相机
   * @param frame 逻辑帧号
   */
  drawBack(ctx: CanvasRenderingContext2D, camera: Camera, frame: number): void {
    /** 舞台资源 */
    const art = this.ensureArt(camera);
    /** 设计宽度 */
    const designWidth = art.designWidth;
    /** 当前闪电状态 */
    const flash = flashAt(art.storm, frame);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    ctx.drawImage(art.sky, (designWidth - art.sky.width) / 2, 0);
    this.drawClouds(ctx, art, camera, frame);
    if (flash.strike && flash.strength > 0.02) {
      this.drawBolt(ctx, art, camera, flash.strike, flash.strength);
    }
    drawLayer(ctx, art.far, designWidth, camera, STAGE_PARALLAX.far);
    drawLayer(ctx, art.mid, designWidth, camera, STAGE_PARALLAX.mid);
    drawLayer(ctx, art.street, designWidth, camera, STAGE_PARALLAX.street);
    this.drawSigns(ctx, art.signs, designWidth, camera, frame);
    this.drawBlinkers(ctx, art, camera, frame);
    drawLayer(ctx, art.shade, designWidth, camera, STAGE_PARALLAX.sky);
    drawLayer(ctx, art.ground, designWidth, camera, STAGE_PARALLAX.ground);
    this.drawMist(ctx, designWidth, frame);
    this.drawStagePosts(ctx, camera);
    this.drawReflections(ctx, art, designWidth, camera, frame);
    this.drawSteam(ctx, art, designWidth, camera, frame);
    this.drawRain(ctx, art, designWidth, camera, frame, false);
    this.drawSplashes(ctx, art.splashes, designWidth, camera, frame);
    this.drawAmbientMotes(ctx, designWidth, camera, frame);

    ctx.restore();
  }

  /**
   * 绘制角色之上的前景天气与暗角：近雨、电缆灯笼、闪电曝光
   * @param ctx 目标画布上下文
   * @param camera 相机
   * @param frame 逻辑帧号
   */
  drawFront(ctx: CanvasRenderingContext2D, camera: Camera, frame: number): void {
    /** 舞台资源 */
    const art = this.ensureArt(camera);
    /** 设计宽度 */
    const designWidth = art.designWidth;
    /** 当前闪电状态 */
    const flash = flashAt(art.storm, frame);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    this.drawRain(ctx, art, designWidth, camera, frame, true);
    this.drawForeground(ctx, designWidth, camera, frame);

    if (flash.strength > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(170, 202, 255, ${0.14 * flash.strength})`;
      ctx.fillRect(0, 0, designWidth, DESIGN_HEIGHT);
      ctx.restore();
    }

    ctx.drawImage(art.vignette, (designWidth - art.vignette.width) / 2, 0);
    ctx.restore();
  }

  /** 当前帧场景闪电强度，供角色受光同步
   * @param frame 逻辑帧号
   */
  flashStrength(frame: number): number {
    if (!this.art) {
      return 0;
    }
    return flashAt(this.art.storm, frame).strength;
  }

  /** 释放舞台资源 */
  dispose(): void {
    this.art = null;
    this.artWidth = -1;
  }

  /**
   * 按当前设计宽度取舞台资源，宽度变化时重建
   * @param camera 相机
   */
  private ensureArt(camera: Camera): StageArt {
    /** 取整后的设计宽度 */
    const width = Math.max(320, Math.round(camera.viewWidth));
    if (this.art && this.artWidth === width) {
      return this.art;
    }
    /** 镜头可跟随的最大世界距离 */
    const followWorld = Math.max(
      0,
      STAGE_HALF_WIDTH - width / (2 * VIEW_ZOOM) + CAMERA_EDGE_OVERSCAN,
    );
    /** 换算成设计像素的边距 */
    const maxShift = followWorld * VIEW_ZOOM;
    this.art = createStageArt(width, maxShift, this.seed);
    this.artWidth = width;
    return this.art;
  }

  /**
   * 绘制缓慢漂移的云层
   * @param ctx 目标画布上下文
   * @param art 舞台资源
   * @param camera 相机
   * @param frame 逻辑帧号
   */
  private drawClouds(
    ctx: CanvasRenderingContext2D,
    art: StageArt,
    camera: Camera,
    frame: number,
  ): void {
    /** 云层平铺宽度 */
    const tileWidth = art.clouds.width;
    if (tileWidth <= 0) {
      return;
    }
    /** 主云层漂移量 */
    const drift = frame * 0.16 + camera.centerX * VIEW_ZOOM * STAGE_PARALLAX.clouds;
    /** 需要绘制的平铺份数 */
    const count = Math.ceil(art.designWidth / tileWidth) + 3;
    for (let pass = 0; pass < 2; pass += 1) {
      /** 次层减速并错位，形成云层纵深 */
      const offset = pass === 0 ? drift : drift * 0.55 + tileWidth * 0.45;
      /** 起始平铺左上角 */
      const start = (art.designWidth - tileWidth) / 2 - mod(offset, tileWidth);
      ctx.save();
      ctx.globalAlpha = pass === 0 ? 0.9 : 0.5;
      for (let i = -1; i < count; i += 1) {
        ctx.drawImage(art.clouds, start + i * tileWidth, 0);
      }
      ctx.restore();
    }
  }

  /**
   * 绘制闪烁的霓虹灯牌
   * @param ctx 目标画布上下文
   * @param signs 灯牌集合
   * @param designWidth 设计宽度
   * @param camera 相机
   * @param frame 逻辑帧号
   */
  private drawSigns(
    ctx: CanvasRenderingContext2D,
    signs: NeonSign[],
    designWidth: number,
    camera: Camera,
    frame: number,
  ): void {
    for (const sign of signs) {
      /** 灯牌中心屏幕 x */
      const x = designWidth / 2 + sign.offsetX - camera.centerX * VIEW_ZOOM * sign.parallax;
      if (x < -100 || x > designWidth + 100) {
        continue;
      }
      /** 闪烁相位 */
      const t = frame * sign.rate + sign.phase;
      /** 主闪烁波形 */
      const wave = 0.72 + 0.22 * Math.sin(t) + 0.06 * Math.sin(t * 3.7);
      /** 偶发的短促熄灭 */
      const dropout = Math.sin(t * 0.31 + 1.7) > 0.985 ? 0.2 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0.2, Math.min(1, wave * dropout));
      ctx.drawImage(sign.image, x - sign.image.width / 2, sign.y - sign.image.height / 2);
      ctx.restore();
    }
  }

  /**
   * 绘制楼顶航空警示灯
   * @param ctx 目标画布上下文
   * @param art 舞台资源
   * @param camera 相机
   * @param frame 逻辑帧号
   */
  private drawBlinkers(
    ctx: CanvasRenderingContext2D,
    art: StageArt,
    camera: Camera,
    frame: number,
  ): void {
    for (const blinker of art.blinkers) {
      /** 灯点屏幕 x */
      const x = art.designWidth / 2
        + blinker.offsetX
        - camera.centerX * VIEW_ZOOM * blinker.parallax;
      if (x < -40 || x > art.designWidth + 40) {
        continue;
      }
      /** 闪烁亮度 */
      const level = Math.max(0, Math.sin(frame * blinker.rate + blinker.phase));
      if (level < 0.05) {
        continue;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255, 64, 64, ${0.25 + level * 0.5})`;
      ctx.beginPath();
      ctx.arc(x, blinker.y, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * 绘制霓虹、路灯与月光在湿地面上的倒影
   * @param ctx 目标画布上下文
   * @param art 舞台资源
   * @param designWidth 设计宽度
   * @param camera 相机
   * @param frame 逻辑帧号
   */
  private drawReflections(
    ctx: CanvasRenderingContext2D,
    art: StageArt,
    designWidth: number,
    camera: Camera,
    frame: number,
  ): void {
    /** 月光倒影屏幕 x，天空层无视差 */
    const moonX = designWidth / 2 + art.moonOffsetX;
    /** 月光倒影闪烁系数 */
    const moonShimmer = 0.65 + 0.35 * Math.sin(frame * 0.045);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    /** 月光倒影竖向渐变 */
    const moonGrad = ctx.createLinearGradient(
      0,
      GROUND_SCREEN_Y,
      0,
      GROUND_SCREEN_Y + 96,
    );
    moonGrad.addColorStop(0, `rgba(190, 214, 245, ${0.13 * moonShimmer})`);
    moonGrad.addColorStop(1, 'rgba(190, 214, 245, 0)');
    ctx.fillStyle = moonGrad;
    ctx.fillRect(moonX - 90, GROUND_SCREEN_Y + 2, 180, 96);
    ctx.restore();

    for (const glow of art.glows) {
      /** 光源屏幕 x */
      const x = designWidth / 2 + glow.offsetX - camera.centerX * VIEW_ZOOM * glow.parallax;
      if (x < -120 || x > designWidth + 120) {
        continue;
      }
      /** 水面扰动系数 */
      const shimmer = 0.7
        + 0.3
          * Math.sin(frame * 0.21 + glow.phase)
          * Math.sin(frame * 0.083 + glow.phase * 2);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      /** 倒影竖向渐变 */
      const grad = ctx.createLinearGradient(
        0,
        GROUND_SCREEN_Y,
        0,
        GROUND_SCREEN_Y + REFLECTION_HEIGHT,
      );
      grad.addColorStop(0, `rgba(${glow.color}, ${0.32 * glow.strength * shimmer})`);
      grad.addColorStop(0.55, `rgba(${glow.color}, ${0.15 * glow.strength * shimmer})`);
      grad.addColorStop(1, `rgba(${glow.color}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(
        x - glow.width / 2,
        GROUND_SCREEN_Y + 2,
        glow.width,
        REFLECTION_HEIGHT,
      );
      ctx.fillStyle = `rgba(${glow.color}, ${0.32 * glow.strength * shimmer})`;
      ctx.fillRect(
        x - glow.width * 0.18,
        GROUND_SCREEN_Y + 2,
        glow.width * 0.36,
        3,
      );
      ctx.restore();
    }
  }

  /**
   * 绘制贴地的缓慢雾气
   * @param ctx 目标画布上下文
   * @param designWidth 设计宽度
   * @param frame 逻辑帧号
   */
  private drawMist(
    ctx: CanvasRenderingContext2D,
    designWidth: number,
    frame: number,
  ): void {
    /** 雾气横向漂移 */
    const drift = Math.sin(frame * 0.0035) * 36;
    /** 雾带渐变 */
    const mist = ctx.createLinearGradient(0, GROUND_SCREEN_Y - 76, 0, GROUND_SCREEN_Y + 26);
    mist.addColorStop(0, 'rgba(110, 150, 190, 0)');
    mist.addColorStop(0.55, 'rgba(110, 150, 190, 0.07)');
    mist.addColorStop(1, 'rgba(110, 150, 190, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(-40 + drift, GROUND_SCREEN_Y - 76, designWidth + 80, 102);
  }

  /**
   * 绘制地面蒸汽口升起的蒸汽
   * @param ctx 目标画布上下文
   * @param art 舞台资源
   * @param designWidth 设计宽度
   * @param camera 相机
   * @param frame 逻辑帧号
   */
  private drawSteam(
    ctx: CanvasRenderingContext2D,
    art: StageArt,
    designWidth: number,
    camera: Camera,
    frame: number,
  ): void {
    for (const vent of art.steam) {
      /** 蒸汽口屏幕 x */
      const x = designWidth / 2
        + vent.offsetX
        - camera.centerX * VIEW_ZOOM * STAGE_PARALLAX.street;
      if (x < -140 || x > designWidth + 140) {
        continue;
      }
      for (let i = 0; i < 3; i += 1) {
        /** 单团蒸汽进度 0~1 */
        const progress = mod(
          frame + vent.phase * vent.period + (i * vent.period) / 3,
          vent.period,
        ) / vent.period;
        /** 团块上升高度 */
        const rise = progress * 86;
        /** 团块横向飘移 */
        const drift = Math.sin(progress * Math.PI * 2 + vent.phase * 6) * 12 * progress;
        /** 团块尺寸 */
        const size = 22 + progress * 62;
        /** 团块透明度 */
        const alpha = (1 - progress) * 0.32 * vent.strength;
        if (alpha < 0.01) {
          continue;
        }
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          art.steamPuff,
          x - size / 2 + drift,
          vent.y - rise - size / 2,
          size,
          size,
        );
        ctx.restore();
      }
    }
  }

  /**
   * 绘制雨滴，按层合成一条路径
   * @param ctx 目标画布上下文
   * @param art 舞台资源
   * @param designWidth 设计宽度
   * @param camera 相机
   * @param frame 逻辑帧号
   * @param front 是否绘制前景雨层
   */
  private drawRain(
    ctx: CanvasRenderingContext2D,
    art: StageArt,
    designWidth: number,
    camera: Camera,
    frame: number,
    front: boolean,
  ): void {
    /** 随时间变化的横风强度 */
    const wind = 1 + 0.3 * Math.sin(frame * 0.006);
    /** 纵向循环周期 */
    const periodY = DESIGN_HEIGHT + 220;
    /** 横向循环周期 */
    const periodX = designWidth + 260;
    for (const layer of art.rain) {
      if (layer.front !== front) {
        continue;
      }
      ctx.save();
      ctx.strokeStyle = `rgba(150, 196, 232, ${layer.alpha})`;
      ctx.lineWidth = layer.width;
      ctx.beginPath();
      for (const drop of layer.drops) {
        /** 雨滴纵坐标 */
        const y = mod(drop.ySeed * periodY + frame * drop.vy * STEP_SECONDS, periodY) - 110;
        /** 雨滴横坐标 */
        const x = mod(
          drop.xSeed * periodX + frame * drop.vx * STEP_SECONDS * wind,
          periodX,
        ) - 130 - camera.centerX * VIEW_ZOOM * layer.parallax;
        ctx.moveTo(x, y);
        ctx.lineTo(x - drop.length * 0.22, y - drop.length);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * 绘制地面积水涟漪
   * @param ctx 目标画布上下文
   * @param splashes 涟漪集合
   * @param designWidth 设计宽度
   * @param camera 相机
   * @param frame 逻辑帧号
   */
  private drawSplashes(
    ctx: CanvasRenderingContext2D,
    splashes: StageArt['splashes'],
    designWidth: number,
    camera: Camera,
    frame: number,
  ): void {
    for (const splash of splashes) {
      /** 扩散进度 0~1 */
      const progress = mod(frame + splash.phase * splash.period, splash.period) / splash.period;
      /** 当前半径 */
      const rx = splash.radius * progress + 0.8;
      /** 透明度随扩散衰减 */
      const alpha = (1 - progress) * 0.3;
      if (alpha <= 0.01) {
        continue;
      }
      /** 涟漪屏幕 x */
      const x = splash.xNorm * designWidth - camera.centerX * VIEW_ZOOM;
      ctx.save();
      ctx.strokeStyle = `rgba(150, 205, 240, ${alpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, splash.y, rx, rx * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * 绘制低透明度的环境微尘，缓慢漂浮并轻微闪烁，丰富雨夜空气层次
   * @param ctx 目标画布上下文
   * @param designWidth 设计宽度
   * @param camera 相机
   * @param frame 逻辑帧号
   */
  private drawAmbientMotes(
    ctx: CanvasRenderingContext2D,
    designWidth: number,
    camera: Camera,
    frame: number,
  ): void {
    /** 微尘跟随镜头的横向偏移量 */
    const shift = camera.centerX * VIEW_ZOOM * 0.22;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const mote of this.motes) {
      /** 当前屏幕横坐标 */
      const x = mod(
        mote.x * (designWidth + 40)
          + frame * mote.vx * STEP_SECONDS
          + Math.sin(frame * mote.swayRate + mote.phase) * mote.sway
          - shift,
        designWidth + 40,
      ) - 20;
      /** 当前屏幕纵坐标 */
      const y = mod(
        mote.y * DESIGN_HEIGHT - frame * mote.vy * STEP_SECONDS,
        DESIGN_HEIGHT,
      );
      /** 明暗闪烁系数 0.1~1 */
      const twinkle = 0.55 + 0.45 * Math.sin(frame * mote.twinkleRate + mote.phase * 1.7);
      /** 最终不透明度 */
      const alpha = mote.alpha * twinkle;
      if (alpha <= 0.012) {
        continue;
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = mote.warm ? 'rgb(255, 202, 132)' : 'rgb(150, 212, 255)';
      ctx.beginPath();
      ctx.arc(x, y, mote.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * 绘制云层后的闪电折线
   * @param ctx 目标画布上下文
   * @param art 舞台资源
   * @param camera 相机
   * @param strike 当前闪电
   * @param strength 当前强度
   */
  private drawBolt(
    ctx: CanvasRenderingContext2D,
    art: StageArt,
    camera: Camera,
    strike: StrikeSpec,
    strength: number,
  ): void {
    /** 折线整体横向偏移 */
    const shift = -camera.centerX * VIEW_ZOOM * STAGE_PARALLAX.far;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(${BOLT_RGB}, ${0.2 * strength})`;
    ctx.lineWidth = 7;
    this.strokeBoltPath(ctx, strike, art.designWidth, shift);
    ctx.strokeStyle = `rgba(${BOLT_RGB}, ${0.85 * strength})`;
    ctx.lineWidth = 2;
    this.strokeBoltPath(ctx, strike, art.designWidth, shift);
    ctx.restore();
  }

  /**
   * 描出闪电折线路径
   * @param ctx 目标画布上下文
   * @param strike 当前闪电
   * @param designWidth 设计宽度
   * @param shift 横向偏移
   */
  private strokeBoltPath(
    ctx: CanvasRenderingContext2D,
    strike: StrikeSpec,
    designWidth: number,
    shift: number,
  ): void {
    ctx.beginPath();
    for (let i = 0; i < strike.bolt.length; i += 1) {
      /** 折线点 */
      const point = strike.bolt[i];
      /** 点的屏幕 x */
      const x = designWidth / 2 + point.offsetX + shift;
      if (i === 0) {
        ctx.moveTo(x, point.y);
      } else {
        ctx.lineTo(x, point.y);
      }
    }
    ctx.stroke();
  }

  /**
   * 绘制场地两侧的边界灯柱，保留对战边界提示
   * @param ctx 目标画布上下文
   * @param camera 相机
   */
  private drawStagePosts(ctx: CanvasRenderingContext2D, camera: Camera): void {
    for (const side of [-1, 1]) {
      /** 边界屏幕 x */
      const x = camera.screenX(side * STAGE_HALF_WIDTH);
      /** 灯柱渐变，底部亮顶部透明 */
      const grad = ctx.createLinearGradient(
        0,
        GROUND_SCREEN_Y - 250,
        0,
        GROUND_SCREEN_Y,
      );
      grad.addColorStop(0, 'rgba(90, 190, 235, 0)');
      grad.addColorStop(0.7, 'rgba(90, 190, 235, 0.28)');
      grad.addColorStop(1, 'rgba(140, 225, 255, 0.5)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 1.2, GROUND_SCREEN_Y - 250, 2.4, 250);
      ctx.fillStyle = 'rgba(150, 235, 255, 0.7)';
      ctx.fillRect(x - 3, GROUND_SCREEN_Y - 252, 6, 4);
    }
  }

  /**
   * 绘制前景电缆与两只摇曳的灯笼
   * @param ctx 目标画布上下文
   * @param designWidth 设计宽度
   * @param camera 相机
   * @param frame 逻辑帧号
   */
  private drawForeground(
    ctx: CanvasRenderingContext2D,
    designWidth: number,
    camera: Camera,
    frame: number,
  ): void {
    /** 前景整体横移 */
    const shift = -camera.centerX * VIEW_ZOOM * STAGE_PARALLAX.foreground;
    /** 电缆随时间轻微起伏 */
    const cableSway = Math.sin(frame * 0.013) * 2;
    /** 第一根电缆控制点 y */
    const cable1Y = 128 + cableSway;
    /** 第二根电缆控制点 y */
    const cable2Y = 176 + cableSway * 1.4;
    /** 电缆水平跨度 */
    const cableSpan = designWidth + 120;
    ctx.save();
    ctx.translate(shift, 0);

    ctx.strokeStyle = 'rgba(2, 4, 8, 0.95)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-60, 54);
    ctx.quadraticCurveTo(designWidth * 0.5, cable1Y, designWidth + 60, 72);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-60, 104);
    ctx.quadraticCurveTo(designWidth * 0.42, cable2Y, designWidth + 60, 120);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(140, 180, 230, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-60, 53);
    ctx.quadraticCurveTo(designWidth * 0.5, cable1Y - 1, designWidth + 60, 71);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-60, 103);
    ctx.quadraticCurveTo(designWidth * 0.42, cable2Y - 1, designWidth + 60, 119);
    ctx.stroke();

    /** 电缆绝缘子的位置比例 */
    const insulatorTs = [0.3, 0.5, 0.7];
    for (let i = 0; i < insulatorTs.length; i += 1) {
      /** 绝缘子屏幕 x */
      const ix = -60 + insulatorTs[i] * cableSpan;
      /** 绝缘子屏幕 y */
      const iy = quadY(insulatorTs[i], 104, cable2Y, 120);
      ctx.fillStyle = '#0a1018';
      ctx.fillRect(ix - 1.5, iy - 1, 3, 5);
      ctx.fillStyle = 'rgba(140, 180, 230, 0.25)';
      ctx.fillRect(ix - 1.5, iy - 1, 3, 1);
    }

    /** 灯笼挂点比例 */
    const anchors = [0.16, 0.84];
    for (let i = 0; i < anchors.length; i += 1) {
      /** 灯笼挂点 x */
      const ax = designWidth * anchors[i];
      /** 挂点在第二根电缆上的曲线参数 */
      const hangT = (ax + 60) / cableSpan;
      /** 灯笼挂点在电缆上的 y */
      const hangY = quadY(hangT, 104, cable2Y, 120);
      /** 灯笼摆动 */
      const sway = Math.sin(frame * 0.021 + i * 2.4) * 1.8;
      /** 蜡烛光晕的呼吸系数 */
      const flicker = 0.85 + 0.15 * Math.sin(frame * 0.09 + i * 2.1);
      ctx.strokeStyle = 'rgba(2, 4, 8, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ax, hangY);
      ctx.lineTo(ax + sway, 152);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(140, 180, 230, 0.28)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(ax, hangY);
      ctx.lineTo(ax + sway, 152);
      ctx.stroke();

      ctx.save();
      ctx.translate(ax + sway, 167);
      /** 灯笼暖光晕 */
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
      glow.addColorStop(0, `rgba(255, 176, 104, ${0.34 * flicker})`);
      glow.addColorStop(0.5, `rgba(255, 152, 82, ${0.14 * flicker})`);
      glow.addColorStop(1, 'rgba(255, 140, 70, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-46, -46, 92, 92);

      ctx.fillStyle = '#8f2a3a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 205, 150, ${0.55 * flicker})`;
      ctx.beginPath();
      ctx.ellipse(0, 1, 4.5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1c0b10';
      ctx.fillRect(-5, -16, 10, 3);
      ctx.fillRect(-5, 13, 10, 3);
      ctx.restore();
    }
    ctx.restore();
  }
}