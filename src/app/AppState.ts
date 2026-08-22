import type { AppPhase } from '../core/types';

const TRANSITIONS: Record<AppPhase, readonly AppPhase[]> = {
  loading: ['permission', 'calibration', 'error'],
  permission: ['loading', 'calibration', 'error'],
  calibration: ['ready', 'permission', 'error'],
  ready: ['active', 'calibration', 'permission', 'error'],
  active: ['paused', 'degradedTracking', 'results', 'calibration', 'error'],
  paused: ['active', 'calibration', 'permission', 'results'],
  degradedTracking: ['active', 'paused', 'results', 'calibration', 'error'],
  error: ['permission', 'calibration', 'loading'],
  results: ['permission', 'calibration', 'active'],
};

export class AppStateMachine {
  private currentPhase: AppPhase = 'loading';

  public get phase(): AppPhase {
    return this.currentPhase;
  }

  public transition(next: AppPhase): AppPhase {
    if (next === this.currentPhase || TRANSITIONS[this.currentPhase].includes(next)) {
      this.currentPhase = next;
      return next;
    }
    throw new Error(`Transición de aplicación no permitida: ${this.currentPhase} → ${next}`);
  }
}
