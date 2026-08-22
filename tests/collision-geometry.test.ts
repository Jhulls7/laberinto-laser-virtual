import { describe, expect, it } from 'vitest';
import type { ActiveBeam, BodySegment } from '../src/core/types';
import { detectCollisions, distanceSegmentToSegment, minimumDistanceToBeams } from '../src/domain/CollisionGeometry';

const bodySegment: BodySegment = {
  id: 'left-forearm',
  startId: 13,
  endId: 15,
  a: { x: 0.2, y: 0.5 },
  b: { x: 0.8, y: 0.5 },
  confidence: 0.95,
};

const beam: ActiveBeam = {
  id: 'test-beam',
  label: 'test',
  pattern: 'horizontal',
  start: { x: 0.5, y: 0.2 },
  end: { x: 0.5, y: 0.8 },
  thickness: 0.02,
  active: true,
  intensity: 1,
  warning: 0,
};

describe('CollisionGeometry', () => {
  it('detects a crossing segment as a collision', () => {
    const hits = detectCollisions([bodySegment], [beam], 0.01, 0.5);
    expect(hits).toHaveLength(1);
    expect(hits[0].distance).toBe(0);
  });

  it('ignores low-confidence landmarks', () => {
    expect(detectCollisions([{ ...bodySegment, confidence: 0.3 }], [beam], 0.02, 0.5)).toHaveLength(0);
  });

  it('reports the nearest active beam without false hits for inactive windows', () => {
    const inactive = { ...beam, active: false };
    expect(distanceSegmentToSegment({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0.5, y: 0 }, { x: 0.5, y: 1 })).toBeCloseTo(0.5);
    expect(minimumDistanceToBeams([bodySegment], [inactive])).toEqual({ distance: 1, beamId: null });
  });
});
