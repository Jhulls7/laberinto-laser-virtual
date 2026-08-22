import type { ActiveBeam, BodySegment, CollisionHit, Point } from '../core/types';
import { clamp, distance, distanceSquared } from '../utils/math';

function cross(a: Point, b: Point, c: Point): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function within(value: number, start: number, end: number): boolean {
  return value >= Math.min(start, end) - 1e-7 && value <= Math.max(start, end) + 1e-7;
}

export function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  const proper = ((abC > 0 && abD < 0) || (abC < 0 && abD > 0)) && ((cdA > 0 && cdB < 0) || (cdA < 0 && cdB > 0));
  if (proper) return true;
  if (Math.abs(abC) < 1e-7 && within(c.x, a.x, b.x) && within(c.y, a.y, b.y)) return true;
  if (Math.abs(abD) < 1e-7 && within(d.x, a.x, b.x) && within(d.y, a.y, b.y)) return true;
  if (Math.abs(cdA) < 1e-7 && within(a.x, c.x, d.x) && within(a.y, c.y, d.y)) return true;
  if (Math.abs(cdB) < 1e-7 && within(b.x, c.x, d.x) && within(b.y, c.y, d.y)) return true;
  return false;
}

export function distancePointToSegment(point: Point, start: Point, end: Point): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared < 1e-12) return distance(point, start);
  const projection = clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared, 0, 1);
  return distance(point, { x: start.x + dx * projection, y: start.y + dy * projection });
}

export function distanceSegmentToSegment(a: Point, b: Point, c: Point, d: Point): number {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(
    distancePointToSegment(a, c, d),
    distancePointToSegment(b, c, d),
    distancePointToSegment(c, a, b),
    distancePointToSegment(d, a, b),
  );
}

export function bodyBeamDistance(segment: BodySegment, beam: ActiveBeam): number {
  return distanceSegmentToSegment(segment.a, segment.b, beam.start, beam.end);
}

export function detectCollisions(
  segments: BodySegment[],
  beams: ActiveBeam[],
  tolerance: number,
  minimumConfidence: number,
): CollisionHit[] {
  const hits: CollisionHit[] = [];
  for (const segment of segments) {
    if (segment.confidence < minimumConfidence) continue;
    for (const beam of beams) {
      if (!beam.active) continue;
      const distanceToBeam = bodyBeamDistance(segment, beam);
      const reach = Math.max(0.004, beam.thickness * 0.5 + tolerance);
      if (distanceToBeam <= reach) {
        hits.push({
          beamId: beam.id,
          segmentId: segment.id,
          distance: distanceToBeam,
          penetration: reach - distanceToBeam,
          confidence: segment.confidence,
        });
      }
    }
  }
  return hits.sort((left, right) => right.penetration - left.penetration);
}

export function minimumDistanceToBeams(segments: BodySegment[], beams: ActiveBeam[]): { distance: number; beamId: string | null } {
  let minimum = Number.POSITIVE_INFINITY;
  let beamId: string | null = null;
  for (const segment of segments) {
    for (const beam of beams) {
      if (!beam.active) continue;
      const candidate = bodyBeamDistance(segment, beam);
      if (candidate < minimum) {
        minimum = candidate;
        beamId = beam.id;
      }
    }
  }
  return { distance: Number.isFinite(minimum) ? minimum : 1, beamId };
}

export function pointInRect(point: Point, rect: { left: number; top: number; right: number; bottom: number }): boolean {
  return point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;
}

export function pointDistanceSquared(a: Point, b: Point): number {
  return distanceSquared(a, b);
}
