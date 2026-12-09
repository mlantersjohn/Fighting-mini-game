import { DESIGN_HEIGHT } from '../core/constants';
import type { SpriteAtlas } from './spriteAtlas';

/** 一次法向渲染所需的精灵绘制数据 */
export interface NormalSpriteDraw {
  /** 精灵图集 */
  atlas: SpriteAtlas;
  /** 帧左上角在源图中的 u 坐标，0~1 */
  u0: number;
  /** 帧左上角在源图中的 v 坐标，0~1 */
  v0: number;
  /** 帧在源图中的 u 尺寸，0~1 */
  uSize: number;
  /** 帧在源图中的 v 尺寸，0~1 */
  vSize: number;
  /** 目标矩形左上角 x，设计像素 */
  x: number;
  /** 目标矩形左上角 y，设计像素 */
  y: number;
  /** 目标矩形宽度，设计像素 */
  width: number;
  /** 目标矩形高度，设计像素 */
  height: number;
  /** 朝向，1 朝右，-1 朝左 */
  facing: 1 | -1;
  /** 亮度系数，1 为原色 */
  tint: number;
}

/** 单张图集对应的 GPU 纹理 */
interface AtlasTextures {
  /** 颜色纹理 */
  albedo: WebGLTexture;
  /** 法向纹理，无数据时为 1x1 透明纹理 */
  normal: WebGLTexture;
}

/** 顶点着色器：按设计像素矩形映射到裁剪空间，并按朝向翻转 UV */
const VERTEX_SHADER_SOURCE = `
attribute vec2 aUnit;
uniform vec2 uViewport;
uniform vec4 uRect;
uniform vec4 uUv;
uniform float uFacing;
varying vec2 vUv;
varying float vFacing;

void main() {
  vec2 position = uRect.xy + aUnit * uRect.zw;
  gl_Position = vec4(
    position.x / uViewport.x * 2.0 - 1.0,
    1.0 - position.y / uViewport.y * 2.0,
    0.0,
    1.0
  );
  float u = uFacing > 0.0 ? aUnit.x : 1.0 - aUnit.x;
  vUv = uUv.xy + vec2(u, aUnit.y) * uUv.zw;
  vFacing = uFacing;
}
`;

/** 片元着色器：夜雨场景的冷月光主光 + 两侧霓虹边缘光 */
const FRAGMENT_SHADER_SOURCE = `
precision mediump float;
varying vec2 vUv;
varying float vFacing;
uniform sampler2D uAlbedo;
uniform sampler2D uNormal;
uniform vec3 uLight;
uniform vec3 uAmbient;
uniform vec3 uKeyColor;
uniform vec3 uRimCool;
uniform vec3 uRimWarm;
uniform float uKeyPower;
uniform float uRimPower;
uniform float uTint;

void main() {
  vec4 base = texture2D(uAlbedo, vUv);
  if (base.a < 0.02) {
    discard;
  }

  vec3 lighting = uAmbient;
  vec4 normalSample = texture2D(uNormal, vUv);
  if (normalSample.a > 0.5) {
    vec3 normal = normalize(normalSample.rgb * 2.0 - 1.0 + vec3(0.0001));
    normal.x *= vFacing;
    float diffuse = max(dot(normal, uLight), 0.0);
    float edge = pow(1.0 - clamp(normal.z, 0.0, 1.0), 2.5);
    float coolSide = clamp(-normal.x, 0.0, 1.0);
    float warmSide = clamp(normal.x, 0.0, 1.0);
    lighting += uKeyColor * (pow(diffuse, 1.35) * uKeyPower);
    lighting += uRimCool * (edge * coolSide * uRimPower);
    lighting += uRimWarm * (edge * warmSide * uRimPower);
  } else {
    lighting += uKeyColor * (uKeyPower * 0.35);
  }

  gl_FragColor = vec4(base.rgb * lighting * uTint, base.a);
}
`;

/** 主光方向：屏幕右上方透云的冷月光，略偏正面 */
const LIGHT_DIRECTION: readonly [number, number, number] = normalizeDirection([0.42, 0.78, 0.46]);

/** 夜雨环境光，冷蓝灰 */
const AMBIENT_COLOR: readonly [number, number, number] = [0.34, 0.4, 0.55];

/** 月光颜色，冷白 */
const KEY_COLOR: readonly [number, number, number] = [0.54, 0.64, 0.86];

/** 左侧霓虹边缘光，青 */
const RIM_COOL: readonly [number, number, number] = [0.3, 0.66, 0.86];

/** 右侧霓虹边缘光，暖金 */
const RIM_WARM: readonly [number, number, number] = [0.9, 0.56, 0.26];

/** 主光基础强度 */
const KEY_POWER = 0.62;

/** 边缘光基础强度 */
const RIM_POWER = 0.3;

/** 闪电时主光追加的强度 */
const FLASH_KEY_BOOST = 0.7;

/**
 * 归一化三维方向
 * @param direction 输入方向
 */
function normalizeDirection(direction: readonly [number, number, number]): [number, number, number] {
  const length = Math.hypot(direction[0], direction[1], direction[2]) || 1;
  return [direction[0] / length, direction[1] / length, direction[2] / length];
}

/**
 * 编译单个着色器
 * @param gl WebGL 上下文
 * @param type 着色器类型
 * @param source 源码
 */
function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS) !== true) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * 链接着色程序
 * @param gl WebGL 上下文
 * @param vertexSource 顶点着色器源码
 * @param fragmentSource 片元着色器源码
 */
function createProgram(
  gl: WebGLRenderingContext,
  vertexSource: string,
  fragmentSource: string,
): WebGLProgram | null {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertexShader || !fragmentShader) {
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    return null;
  }
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);
  if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

/**
 * 创建单位四边形顶点缓冲，两个三角形覆盖 0~1 区域
 * @param gl WebGL 上下文
 */
function createQuadBuffer(gl: WebGLRenderingContext): WebGLBuffer | null {
  const buffer = gl.createBuffer();
  if (!buffer) {
    return null;
  }
  const vertices = new Float32Array([
    0, 0, 1, 0, 0, 1,
    0, 1, 1, 0, 1, 1,
  ]);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  return buffer;
}

/**
 * 创建近邻采样的纹理
 * @param gl WebGL 上下文
 * @param source 图像或像素数据
 */
function createTexture(gl: WebGLRenderingContext, source: TexImageSource): WebGLTexture | null {
  const texture = gl.createTexture();
  if (!texture) {
    return null;
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

/**
 * 创建 1x1 透明纹理，用于没有法向数据的图集
 * @param gl WebGL 上下文
 */
function createEmptyTexture(gl: WebGLRenderingContext): WebGLTexture | null {
  const texture = gl.createTexture();
  if (!texture) {
    return null;
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([0, 0, 0, 0]),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

/** 基于 WebGL 的法向受光精灵渲染器 */
export class NormalShaderRenderer {
  /** 离屏画布，绘制完成后叠加到主画布 */
  readonly canvas: HTMLCanvasElement;

  /** WebGL 上下文，初始化失败时为 null */
  private gl: WebGLRenderingContext | null;

  /** 着色程序，初始化失败时为 null */
  private program: WebGLProgram | null;

  /** 单位四边形缓冲 */
  private quadBuffer: WebGLBuffer | null;

  /** aUnit 属性位置 */
  private unitAttribute: number;

  /** 统一变量位置 */
  private readonly uniforms: Record<
    | 'viewport'
    | 'rect'
    | 'uv'
    | 'facing'
    | 'albedo'
    | 'normal'
    | 'light'
    | 'ambient'
    | 'keyColor'
    | 'rimCool'
    | 'rimWarm'
    | 'keyPower'
    | 'rimPower'
    | 'tint',
    WebGLUniformLocation | null
  >;

  /** 图集到纹理的缓存 */
  private readonly textures = new Map<SpriteAtlas, AtlasTextures | null>();

  constructor() {
    this.canvas = document.createElement('canvas');
    this.gl = this.canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
      depth: false,
      stencil: false,
    }) as WebGLRenderingContext | null;
    this.program = this.gl
      ? createProgram(this.gl, VERTEX_SHADER_SOURCE, FRAGMENT_SHADER_SOURCE)
      : null;
    this.quadBuffer = this.gl && this.program ? createQuadBuffer(this.gl) : null;
    this.unitAttribute = this.gl && this.program
      ? this.gl.getAttribLocation(this.program, 'aUnit')
      : -1;

    if (!this.gl || !this.program || this.unitAttribute < 0) {
      this.gl = null;
      this.program = null;
      this.quadBuffer = null;
    }

    this.uniforms = {
      viewport: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uViewport') : null,
      rect: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uRect') : null,
      uv: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uUv') : null,
      facing: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uFacing') : null,
      albedo: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uAlbedo') : null,
      normal: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uNormal') : null,
      light: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uLight') : null,
      ambient: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uAmbient') : null,
      keyColor: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uKeyColor') : null,
      rimCool: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uRimCool') : null,
      rimWarm: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uRimWarm') : null,
      keyPower: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uKeyPower') : null,
      rimPower: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uRimPower') : null,
      tint: this.gl && this.program ? this.gl.getUniformLocation(this.program, 'uTint') : null,
    };
  }

  /** 当前环境是否支持法向渲染 */
  get available(): boolean {
    return this.gl !== null && this.program !== null && this.quadBuffer !== null;
  }

  /** 丢弃缓存的纹理，图集替换后调用 */
  clearTextures(): void {
    const gl = this.gl;
    if (gl) {
      for (const textures of this.textures.values()) {
        if (textures) {
          gl.deleteTexture(textures.albedo);
          gl.deleteTexture(textures.normal);
        }
      }
    }
    this.textures.clear();
  }

  /**
   * 绘制一批受光精灵，结果写入离屏画布
   * @param sprites 精灵绘制数据
   * @param pixelWidth 目标画布像素宽度
   * @param pixelHeight 目标画布像素高度
   * @param designWidth 画布对应的设计宽度，铺满窗口时随比例变化
   * @param flash 场景闪电强度 0~1，用于同步照亮角色
   */
  draw(
    sprites: readonly NormalSpriteDraw[],
    pixelWidth: number,
    pixelHeight: number,
    designWidth: number,
    flash: number = 0,
  ): boolean {
    const gl = this.gl;
    const program = this.program;
    const quadBuffer = this.quadBuffer;
    if (!gl || !program || !quadBuffer || sprites.length === 0 || gl.isContextLost()) {
      return false;
    }

    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }

    gl.viewport(0, 0, pixelWidth, pixelHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.enableVertexAttribArray(this.unitAttribute);
    gl.vertexAttribPointer(this.unitAttribute, 2, gl.FLOAT, false, 0, 0);

    gl.uniform2f(this.uniforms.viewport, designWidth, DESIGN_HEIGHT);
    gl.uniform3f(this.uniforms.light, LIGHT_DIRECTION[0], LIGHT_DIRECTION[1], LIGHT_DIRECTION[2]);
    gl.uniform3f(this.uniforms.ambient, AMBIENT_COLOR[0], AMBIENT_COLOR[1], AMBIENT_COLOR[2]);
    gl.uniform3f(this.uniforms.keyColor, KEY_COLOR[0], KEY_COLOR[1], KEY_COLOR[2]);
    gl.uniform3f(this.uniforms.rimCool, RIM_COOL[0], RIM_COOL[1], RIM_COOL[2]);
    gl.uniform3f(this.uniforms.rimWarm, RIM_WARM[0], RIM_WARM[1], RIM_WARM[2]);
    gl.uniform1f(this.uniforms.keyPower, KEY_POWER + flash * FLASH_KEY_BOOST);
    gl.uniform1f(this.uniforms.rimPower, RIM_POWER);
    gl.uniform1i(this.uniforms.albedo, 0);
    gl.uniform1i(this.uniforms.normal, 1);

    let drawn = 0;
    for (const sprite of sprites) {
      const textures = this.ensureTextures(sprite.atlas);
      if (!textures) {
        continue;
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures.albedo);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textures.normal);

      gl.uniform4f(this.uniforms.rect, sprite.x, sprite.y, sprite.width, sprite.height);
      gl.uniform4f(this.uniforms.uv, sprite.u0, sprite.v0, sprite.uSize, sprite.vSize);
      gl.uniform1f(this.uniforms.facing, sprite.facing);
      gl.uniform1f(this.uniforms.tint, sprite.tint);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      drawn += 1;
    }

    return drawn > 0;
  }

  /**
   * 取得或创建图集纹理
   * @param atlas 精灵图集
   */
  private ensureTextures(atlas: SpriteAtlas): AtlasTextures | null {
    if (this.textures.has(atlas)) {
      return this.textures.get(atlas) ?? null;
    }

    const gl = this.gl;
    if (!gl || !atlas.image) {
      return null;
    }

    const albedo = createTexture(gl, atlas.image);
    const normal = atlas.normalImage ? createTexture(gl, atlas.normalImage) : createEmptyTexture(gl);
    if (!albedo || !normal) {
      return null;
    }

    const textures: AtlasTextures = { albedo, normal };
    this.textures.set(atlas, textures);
    return textures;
  }

  /** 释放 GPU 资源 */
  dispose(): void {
    this.clearTextures();
    const gl = this.gl;
    if (gl) {
      if (this.quadBuffer) {
        gl.deleteBuffer(this.quadBuffer);
      }
      if (this.program) {
        gl.deleteProgram(this.program);
      }
    }
    this.gl = null;
    this.program = null;
    this.quadBuffer = null;
  }
}