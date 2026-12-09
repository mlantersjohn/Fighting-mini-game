import {
  CAMERA_EDGE_OVERSCAN,
  DESIGN_WIDTH,
  GROUND_SCREEN_Y,
  STAGE_HALF_WIDTH,
  VIEW_ZOOM,
} from '../core/constants';
import { clamp } from '../core/math';
import type { Actor } from '../core/types';

/** 相机：固定倍率，可视宽度随画布自适应；场地装不下时跟随双方中点并在场地边界内钳制 */
export class Camera {
  /** 固定放大倍率 */
  zoom: number = VIEW_ZOOM;

  /** 相机中心的世界 x 坐标 */
  centerX: number = 0;

  /** 当前画布对应的设计宽度，铺满窗口时由渲染层同步 */
  viewWidth: number = DESIGN_WIDTH;

  /**
   * 同步画布对应的设计宽度，窗口比场地窄时据此让镜头跟随双方
   * @param width 设计宽度，设计像素
   */
  setViewWidth(width: number): void {
    this.viewWidth = width;
  }

  /**
   * 根据双方位置更新相机中心；场地宽度不超过可视范围时中心固定
   * @param a 第一个角色
   * @param b 第二个角色
   */
  update(a: Actor, b: Actor): void {
    /** 可视半宽换算到世界坐标 */
    const viewHalfWidth = this.viewWidth / (2 * this.zoom);
    /** 镜头中心可移动的世界 x 绝对值上限，场地装得下时为 0 */
    const limit = Math.max(0, STAGE_HALF_WIDTH - viewHalfWidth + CAMERA_EDGE_OVERSCAN);
    this.centerX = clamp(
      (a.pos.x + b.pos.x) / 2,
      -limit,
      limit,
    );
  }

  /**
   * 世界 x 转换到设计分辨率屏幕 x
   * @param worldX 世界 x 坐标
   */
  screenX(worldX: number): number {
    return this.viewWidth / 2 + (worldX - this.centerX) * this.zoom;
  }

  /**
   * 世界 y 转换到设计分辨率屏幕 y
   * @param worldY 世界 y 坐标
   */
  screenY(worldY: number): number {
    return GROUND_SCREEN_Y - worldY * this.zoom;
  }
}