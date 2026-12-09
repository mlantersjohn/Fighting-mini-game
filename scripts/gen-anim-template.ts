import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { AtlasMeta } from '../src/game/render/spriteAtlas';

/** 目标图集路径，默认读取 fighterA */
const target = process.argv[2] ?? join(process.cwd(), 'public', 'sprites', 'fighterA.json');

if (!existsSync(target)) {
  console.error(`未找到图集文件: ${target}`);
  console.error('用法: npm run gen:anim -- public/sprites/fighterA.json');
  process.exitCode = 1;
} else {
  const meta = JSON.parse(readFileSync(target, 'utf8')) as AtlasMeta;
  const groups = new Map<string, Array<{ index: number; name: string }>>();

  for (const name of Object.keys(meta.frames ?? {})) {
    const match = /^(.+)_(\d+)$/.exec(name);
    if (!match) {
      continue;
    }
    const actionId = match[1];
    const index = Number(match[2]);
    const list = groups.get(actionId) ?? [];
    list.push({ index, name });
    groups.set(actionId, list);
  }

  console.log(`// 由 ${basename(target)} 生成的动画配置模板`);
  console.log('export const animTemplates = {');
  for (const [actionId, frames] of groups) {
    frames.sort((a, b) => a.index - b.index);
    const names = frames.map((frame) => `'${frame.name}'`).join(', ');
    console.log(`  ${actionId}: { frames: [${names}] },`);
  }
  console.log('};');
}
