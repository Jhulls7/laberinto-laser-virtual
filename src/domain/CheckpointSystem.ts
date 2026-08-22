import type { CheckpointDefinition, CheckpointState, Point } from '../core/types';
import { distance } from '../utils/math';

export class CheckpointSystem {
  private reached = 0;
  private lastId: string | null = null;

  public reset(): void {
    this.reached = 0;
    this.lastId = null;
  }

  public update(center: Point | null, checkpoints: CheckpointDefinition[]): CheckpointDefinition | null {
    if (!center || this.reached >= checkpoints.length) return null;
    const next = checkpoints[this.reached];
    if (distance(center, next.position) > next.radius) return null;
    this.reached += 1;
    this.lastId = next.id;
    return next;
  }

  public getState(total: number): CheckpointState {
    return { reached: this.reached, total, lastId: this.lastId };
  }
}
