import type { RawLandmark } from '../core/types';
import { clamp } from '../utils/math';

export class ReplayPoseSource {
  private startedAt = 0;

  public reset(timestamp = performance.now()): void {
    this.startedAt = timestamp;
  }

  public sample(timestamp: number): RawLandmark[] {
    if (this.startedAt === 0) this.reset(timestamp);
    const time = Math.max(0, timestamp - this.startedAt) / 1000;
    const route = (Math.sin(time * 0.32 - 0.9) + 1) * 0.5;
    const centerX = 0.2 + route * 0.6;
    const centerY = 0.56 + Math.sin(time * 0.85) * 0.035;
    const sway = Math.sin(time * 1.45) * 0.045;
    const reach = Math.sin(time * 0.58 + 1.1) * 0.055;
    const landmarks: RawLandmark[] = Array.from({ length: 33 }, () => ({ x: centerX, y: centerY, visibility: 0, presence: 0 }));
    const set = (id: number, x: number, y: number, confidence = 0.98): void => {
      landmarks[id] = { x: clamp(x, 0.015, 0.985), y: clamp(y, 0.02, 0.98), visibility: confidence, presence: confidence };
    };

    set(0, centerX + sway * 0.35, 0.19 + Math.sin(time * 0.6) * 0.008);
    set(11, centerX - 0.105, 0.34 + sway * 0.22);
    set(12, centerX + 0.105, 0.34 - sway * 0.22);
    set(13, centerX - 0.18 - reach * 0.3, 0.46 - reach * 0.35);
    set(14, centerX + 0.18 + reach * 0.3, 0.46 + reach * 0.35);
    set(15, centerX - 0.28 - reach, 0.58 - Math.sin(time * 0.72) * 0.08);
    set(16, centerX + 0.28 + reach, 0.58 + Math.sin(time * 0.72) * 0.08);
    set(23, centerX - 0.075, centerY);
    set(24, centerX + 0.075, centerY);
    set(25, centerX - 0.115 - sway * 0.25, 0.76 + Math.sin(time * 0.58) * 0.012);
    set(26, centerX + 0.115 + sway * 0.25, 0.76 - Math.sin(time * 0.58) * 0.012);
    set(27, centerX - 0.14 - sway * 0.3, 0.94);
    set(28, centerX + 0.14 + sway * 0.3, 0.94);
    return landmarks;
  }
}
