/**
 * 描边一个矩形
 * @param ctx 目标画布上下文
 * @param x 左上角 x
 * @param y 左上角 y
 * @param width 宽度
 * @param height 高度
 * @param color 描边颜色
 * @param dashed 是否使用虚线
 */
export function strokeRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  dashed: boolean = false,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  if (dashed) {
    ctx.setLineDash([6, 4]);
  }
  ctx.strokeRect(x, y, width, height);
  ctx.restore();
}

/**
 * 填充并描边一个矩形
 * @param ctx 目标画布上下文
 * @param x 左上角 x
 * @param y 左上角 y
 * @param width 宽度
 * @param height 高度
 * @param stroke 描边颜色
 * @param fill 填充颜色
 */
export function fillAndStrokeRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  stroke: string,
  fill: string,
): void {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, width, height);
  ctx.restore();
}

/**
 * 绘制一段文本
 * @param ctx 目标画布上下文
 * @param text 文本内容
 * @param x 文本左上角 x
 * @param y 文本基线 y
 * @param color 文本颜色
 * @param font 字体设置
 */
export function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  font: string = '12px monospace',
): void {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
  ctx.restore();
}
