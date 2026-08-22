import { describe, expect, it } from 'vitest';
import { TemporalPointSmoother } from '../src/utils/smoothing';

describe('TemporalPointSmoother', () => {
  it('starts at the first sample and limits a sudden jump', () => {
    const smoother = new TemporalPointSmoother(0.6, 1);
    expect(smoother.update(1, { x: 0, y: 0 }, 1 / 30)).toEqual({ x: 0, y: 0 });
    const next = smoother.update(1, { x: 1, y: 0 }, 1 / 30);
    expect(next.x).toBeGreaterThan(0);
    expect(next.x).toBeLessThan(0.1);
  });

  it('keeps independent landmark histories', () => {
    const smoother = new TemporalPointSmoother(0.5);
    smoother.update(1, { x: 0.2, y: 0.2 }, 1 / 30);
    smoother.update(2, { x: 0.8, y: 0.8 }, 1 / 30);
    expect(smoother.update(1, { x: 0.3, y: 0.2 }, 1 / 30).x).toBeLessThan(0.3);
    expect(smoother.update(2, { x: 0.7, y: 0.8 }, 1 / 30).x).toBeGreaterThan(0.7);
  });
});
