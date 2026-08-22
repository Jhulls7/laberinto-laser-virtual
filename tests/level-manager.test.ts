import { describe, expect, it } from 'vitest';
import { LevelManager } from '../src/domain/LevelManager';
import { CheckpointSystem } from '../src/domain/CheckpointSystem';

describe('LevelManager and CheckpointSystem', () => {
  it('exposes three ordered levels and advances deterministically', () => {
    const manager = new LevelManager();
    expect(manager.total).toBe(3);
    expect(manager.current().number).toBe(1);
    expect(manager.advance()?.number).toBe(2);
    expect(manager.advance()?.number).toBe(3);
    expect(manager.advance()).toBeNull();
  });

  it('requires checkpoints in sequence', () => {
    const manager = new LevelManager();
    const checkpoints = manager.current().checkpoints;
    const system = new CheckpointSystem();
    expect(system.update(checkpoints[1].position, checkpoints)).toBeNull();
    expect(system.update(checkpoints[0].position, checkpoints)?.id).toBe(checkpoints[0].id);
    expect(system.getState(checkpoints.length).reached).toBe(1);
  });
});
