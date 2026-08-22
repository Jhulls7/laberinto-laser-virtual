import type { ActiveBeam, BeamDefinition, LevelDefinition, Point } from '../core/types';
import { clamp, lerp, wrap } from '../utils/math';

function offsetPoint(point: Point, axis: 'x' | 'y' | 'both', offset: number): Point {
  return {
    x: clamp(point.x + (axis === 'x' || axis === 'both' ? offset : 0), 0, 1),
    y: clamp(point.y + (axis === 'y' || axis === 'both' ? offset : 0), 0, 1),
  };
}

export class BeamSystem {
  public evaluate(level: LevelDefinition, elapsedSeconds: number): ActiveBeam[] {
    return level.beams.map((definition) => this.evaluateBeam(definition, elapsedSeconds));
  }

  private evaluateBeam(definition: BeamDefinition, elapsedSeconds: number): ActiveBeam {
    let start = definition.start;
    let end = definition.end;
    let intensity = 1;
    let active = true;
    let warning = 0;
    const motion = definition.motion;
    if (motion) {
      const phase = elapsedSeconds * motion.frequency * Math.PI * 2 + motion.phase;
      const wave = Math.sin(phase);
      if (motion.type === 'sinusoidal') {
        const amount = wave * motion.amplitude;
        start = offsetPoint(start, motion.axis, amount);
        end = offsetPoint(end, motion.axis, amount);
        warning = Math.abs(wave) * 0.26;
      } else {
        intensity = 0.58 + Math.abs(wave) * 0.42;
        warning = 0.22 + Math.abs(wave) * 0.28;
      }
    }
    if (definition.safeWindow) {
      const window = definition.safeWindow;
      const cyclePosition = wrap(elapsedSeconds + window.phase, 0, window.period);
      const opening = cyclePosition < window.openDuration;
      active = !opening;
      warning = opening ? 0 : lerp(0.18, 0.52, (cyclePosition - window.openDuration) / Math.max(0.1, window.period - window.openDuration));
      intensity = opening ? 0.14 : 0.86;
    }
    return {
      ...definition,
      start,
      end,
      active,
      intensity,
      warning: clamp(warning, 0, 1),
    };
  }
}
