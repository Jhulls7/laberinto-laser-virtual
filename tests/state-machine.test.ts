import { describe, expect, it } from 'vitest';
import { AppStateMachine } from '../src/app/AppState';

describe('AppStateMachine', () => {
  it('allows the expected camera onboarding sequence', () => {
    const state = new AppStateMachine();
    expect(state.transition('permission')).toBe('permission');
    expect(state.transition('loading')).toBe('loading');
    expect(state.transition('calibration')).toBe('calibration');
    expect(state.transition('ready')).toBe('ready');
    expect(state.transition('active')).toBe('active');
    expect(state.transition('paused')).toBe('paused');
    expect(state.transition('active')).toBe('active');
  });

  it('rejects an impossible direct transition', () => {
    const state = new AppStateMachine();
    expect(() => state.transition('results')).toThrow();
  });
});
