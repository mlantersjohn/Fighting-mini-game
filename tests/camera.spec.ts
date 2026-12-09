import { describe, expect, it } from 'vitest';
import { createActor } from '../src/game/core/actor';
import { DESIGN_WIDTH, STAGE_HALF_WIDTH } from '../src/game/core/constants';
import { Camera } from '../src/game/render/camera';

/**
 * 创建位于指定世界 x 的角色
 * @param x 世界 x 坐标
 */
function actorAt(x: number) {
  return createActor(0, x, 1);
}

describe('相机取景', () => {
  it('双方居中时镜头居中', () => {
    const camera = new Camera();
    camera.update(actorAt(-50), actorAt(50));
    expect(camera.centerX).toBe(0);
  });

  it('双方分站场地两端时镜头不动，两人都在画内', () => {
    const camera = new Camera();
    camera.update(actorAt(-STAGE_HALF_WIDTH), actorAt(STAGE_HALF_WIDTH));

    expect(camera.centerX).toBe(0);
    expect(camera.screenX(-STAGE_HALF_WIDTH)).toBeGreaterThan(0);
    expect(camera.screenX(STAGE_HALF_WIDTH)).toBeLessThan(DESIGN_WIDTH);
  });

  it('两人同侧贴墙时镜头不动，角色仍在画内', () => {
    const camera = new Camera();
    camera.update(actorAt(STAGE_HALF_WIDTH - 10), actorAt(STAGE_HALF_WIDTH));

    expect(camera.centerX).toBe(0);
    expect(camera.screenX(STAGE_HALF_WIDTH)).toBeLessThan(DESIGN_WIDTH);
    expect(camera.screenX(STAGE_HALF_WIDTH - 10)).toBeGreaterThan(0);
  });

  it('窗口窄于场地时镜头跟随双方中点，两人仍在画内', () => {
    const camera = new Camera();
    camera.setViewWidth(960);
    camera.update(actorAt(200), actorAt(380));

    expect(camera.centerX).toBeGreaterThan(0);
    expect(camera.screenX(200)).toBeGreaterThan(0);
    expect(camera.screenX(380)).toBeLessThan(960);
  });
});