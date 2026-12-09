import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fighterAActions } from '../src/game/characters/fighterA/actions';
import { validateActions } from '../src/game/data/validate';
import type { AtlasMeta } from '../src/game/render/spriteAtlas';

/** 项目根目录 */
const root = process.cwd();

/** 图集目录 */
const spriteDir = join(root, 'public', 'sprites');

/** 阻断性错误 */
const errors: string[] = [];

/** 非阻断警告 */
const warnings: string[] = [];

/** 所有图集中出现过的帧名 */
const frameNames = new Set<string>();

/**
 * 校验单张图集的元数据
 * @param file 图集 JSON 文件名
 */
function validateAtlas(file: string): void {
  const path = join(spriteDir, file);
  let meta: AtlasMeta;

  try {
    meta = JSON.parse(readFileSync(path, 'utf8')) as AtlasMeta;
  } catch (error) {
    errors.push(`${file}: JSON 解析失败 (${String(error)})`);
    return;
  }

  if (!meta.image) {
    errors.push(`${file}: 缺少 image 字段`);
  } else if (!existsSync(join(spriteDir, meta.image))) {
    errors.push(`${file}: 引用的图片不存在 ${meta.image}`);
  }

  if (meta.normalImage && !existsSync(join(spriteDir, meta.normalImage))) {
    errors.push(`${file}: 引用的法向图不存在 ${meta.normalImage}`);
  }

  const frames = meta.frames ?? {};
  for (const [name, frame] of Object.entries(frames)) {
    frameNames.add(name);

    if (frame.w <= 0 || frame.h <= 0) {
      errors.push(`${file}: 帧 ${name} 的宽高非法 (${frame.w}x${frame.h})`);
    }

    const pivotX = frame.pivotX ?? frame.w / 2;
    const pivotY = frame.pivotY ?? frame.h;
    if (pivotX < 0 || pivotX > frame.w || pivotY < 0 || pivotY > frame.h) {
      errors.push(`${file}: 帧 ${name} 的 pivot 越界 (${pivotX}, ${pivotY})`);
    }

    if (meta.frameWidth !== undefined && frame.w > meta.frameWidth) {
      warnings.push(`${file}: 帧 ${name} 横向超出 frameWidth`);
    }
    if (meta.frameHeight !== undefined && frame.h > meta.frameHeight) {
      warnings.push(`${file}: 帧 ${name} 纵向超出 frameHeight`);
    }
  }
}

if (!existsSync(spriteDir)) {
  warnings.push('未找到 public/sprites 目录，跳过图集交叉检查');
} else {
  const files = readdirSync(spriteDir).filter((file) => file.endsWith('.json'));
  if (files.length === 0) {
    warnings.push('public/sprites 下没有图集 JSON，跳过图集交叉检查');
  }
  for (const file of files) {
    validateAtlas(file);
  }
}

const actionIssues = validateActions(fighterAActions);
for (const issue of actionIssues) {
  errors.push(`[actions] ${issue}`);
}

/** 动作数据引用到的动画帧 */
const referencedFrames = new Set<string>();
for (const action of fighterAActions) {
  if (!action.anim) {
    continue;
  }
  for (const frame of action.anim.frames) {
    referencedFrames.add(frame);
  }

  if (frameNames.size === 0) {
    continue;
  }

  const missing = action.anim.frames.filter((frame) => !frameNames.has(frame));
  if (missing.length === 0) {
    continue;
  }

  if (missing.length === action.anim.frames.length) {
    warnings.push(`[actions] ${action.id} 的精灵帧尚未提供，继续占位渲染`);
  } else {
    errors.push(`[actions] ${action.id} 缺少帧: ${missing.join(', ')}`);
  }
}

if (frameNames.size === 0 && referencedFrames.size > 0) {
  warnings.push(`尚无图集帧，动作动画共 ${referencedFrames.size} 帧待提供（当前走占位渲染）`);
}

const unusedFrames = [...frameNames].filter((frame) => !referencedFrames.has(frame));
if (unusedFrames.length > 0) {
  warnings.push(`未被动作引用的图集帧: ${unusedFrames.join(', ')}`);
}

if (warnings.length > 0) {
  console.log('警告:');
  for (const warning of warnings) {
    console.log(`  - ${warning}`);
  }
}

if (errors.length > 0) {
  console.error('校验失败:');
  for (const error of errors) {
    console.error(`  - ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(`校验通过：${fighterAActions.length} 个动作，${frameNames.size} 个图集帧，${basename(spriteDir)} 检查完成。`);
}
