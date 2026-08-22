import type { Point } from '../core/types';
import { clamp, distance, lerpPoint } from './math';

export class TemporalPointSmoother {
  private readonly points = new Map<number, Point>();

  public constructor(private readonly baseAlpha: number, private readonly maxSpeed = 2.8) {}

  public update(id: number, raw: Point, dt: number, alphaOverride?: number): Point {
    const previous = this.points.get(id);
    if (!previous) {
      const initial = { x: raw.x, y: raw.y };
      this.points.set(id, initial);
      return initial;
    }

    const safeDt = clamp(dt, 1 / 120, 0.2);
    const maxDistance = this.maxSpeed * safeDt;
    const delta = distance(previous, raw);
    const constrained = delta > maxDistance
      ? lerpPoint(previous, raw, maxDistance / (delta || 1))
      : raw;
    const adaptiveAlpha = clamp((alphaOverride ?? this.baseAlpha) + Math.min(delta * 1.8, 0.2), 0.2, 0.96);
    const smoothed = lerpPoint(previous, constrained, adaptiveAlpha);
    this.points.set(id, smoothed);
    return smoothed;
  }

  public clear(): void {
    this.points.clear();
  }
}
