import type { ActiveBeam } from '../core/types';
import { clamp } from '../utils/math';

export class BeamRenderer {
  public draw(ctx: CanvasRenderingContext2D, beam: ActiveBeam, width: number, height: number, time: number, reducedMotion: boolean): void {
    const startX = beam.start.x * width;
    const startY = beam.start.y * height;
    const endX = beam.end.x * width;
    const endY = beam.end.y * height;
    const pulse = reducedMotion ? 0.5 : 0.5 + Math.sin(time * 0.006 + beam.id.length) * 0.16;
    const alpha = beam.active ? clamp(0.64 + beam.intensity * 0.28 + pulse * 0.08, 0.35, 1) : 0.18;
    const color = beam.active ? '#ff3b62' : '#55708f';
    const glowWidth = Math.max(6, beam.thickness * width * 1.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineWidth = glowWidth;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = beam.active ? 22 + beam.warning * 22 : 8;
    if (!beam.active) ctx.setLineDash([8, 14]);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = beam.active ? 0.94 : 0.42;
    ctx.lineWidth = Math.max(1.5, beam.thickness * width * 0.42);
    ctx.strokeStyle = beam.active ? '#ffd4dc' : '#a1b6d0';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    if (beam.warning > 0.2 && beam.active) {
      ctx.globalAlpha = beam.warning * 0.68;
      ctx.lineWidth = Math.max(2, beam.thickness * width * (1.4 + beam.warning));
      ctx.strokeStyle = '#ffbd5c';
      ctx.setLineDash(reducedMotion ? [4, 10] : [10, 8]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }
    ctx.restore();
  }
}
