import type { ActiveBeam, BodyPose, GameEvent, GameSnapshot, LevelDefinition } from '../core/types';
import { clamp, distance, formatTime } from '../utils/math';
import { BeamSystem } from './BeamSystem';
import { CheckpointSystem } from './CheckpointSystem';
import { detectCollisions, minimumDistanceToBeams } from './CollisionGeometry';
import { LevelManager } from './LevelManager';

export interface GameEngineOptions {
  tolerance: number;
  minimumConfidence: number;
  onEvent?: (event: GameEvent) => void;
}

export class GameEngine {
  private readonly levelManager = new LevelManager();
  private readonly beamSystem = new BeamSystem();
  private readonly checkpointSystem = new CheckpointSystem();
  private readonly options: GameEngineOptions;
  private tolerance: number;
  private minimumConfidence: number;
  private snapshot: GameSnapshot;
  private activeBeams: ActiveBeam[] = [];
  private collisionCooldown = 0;
  private collisionStreak = 0;
  private lastUpdateAt = 0;

  public constructor(options: GameEngineOptions) {
    this.options = options;
    this.tolerance = options.tolerance;
    this.minimumConfidence = options.minimumConfidence;
    this.snapshot = this.makeSnapshot('idle', this.levelManager.current());
  }

  public setCollisionSettings(tolerance: number, minimumConfidence: number): void {
    this.tolerance = clamp(tolerance, 0.004, 0.05);
    this.minimumConfidence = clamp(minimumConfidence, 0.2, 0.95);
  }

  public reset(): void {
    const level = this.levelManager.reset();
    this.checkpointSystem.reset();
    this.activeBeams = this.beamSystem.evaluate(level, 0);
    this.collisionCooldown = 0;
    this.collisionStreak = 0;
    this.lastUpdateAt = 0;
    this.snapshot = this.makeSnapshot('idle', level);
  }

  public start(): void {
    if (this.snapshot.status === 'results') this.reset();
    this.snapshot = { ...this.snapshot, status: 'active', message: 'Cruza la sala. Evita el haz rojo.' };
    this.lastUpdateAt = performance.now();
  }

  public pause(): void {
    if (this.snapshot.status === 'active' || this.snapshot.status === 'impact') {
      this.snapshot = { ...this.snapshot, status: 'paused', message: 'Sesión en pausa.' };
    }
  }

  public resume(): void {
    if (this.snapshot.status === 'paused') {
      this.snapshot = { ...this.snapshot, status: 'active', message: 'Tracking recuperado. Continúa.' };
      this.lastUpdateAt = performance.now();
    }
  }

  public update(pose: BodyPose | null, dt: number, now: number): void {
    const status = this.snapshot.status;
    if (status === 'idle' || status === 'paused' || status === 'results') return;
    const level = this.levelManager.current();
    const safeDt = clamp(dt, 0, 0.1);

    if (status === 'transition') {
      this.activeBeams = this.beamSystem.evaluate(level, this.snapshot.elapsed);
      if (now >= this.snapshot.transitionUntil) this.enterNextLevel(now);
      return;
    }
    if (status === 'impact') {
      this.activeBeams = this.beamSystem.evaluate(level, this.snapshot.elapsed);
      if (now >= this.snapshot.impactUntil) {
        this.snapshot = { ...this.snapshot, status: 'active', message: 'Impacto contenido. Respira y sigue.' };
        this.options.onEvent?.({ type: 'impactEnded', message: this.snapshot.message, score: this.snapshot.score });
      }
      return;
    }

    this.activeBeams = this.beamSystem.evaluate(level, this.snapshot.elapsed);
    this.collisionCooldown = Math.max(0, this.collisionCooldown - safeDt);
    if (!pose || !pose.valid || pose.status === 'lost') {
      this.snapshot = { ...this.snapshot, trackingLost: true, message: 'Tracking pausado: vuelve a colocarte dentro del encuadre.' };
      return;
    }
    if (pose.status === 'degraded') {
      this.snapshot = { ...this.snapshot, trackingLost: true, message: 'Tracking degradado: evita moverte hasta recuperar la silueta.' };
      return;
    }

    this.snapshot = { ...this.snapshot, trackingLost: false, elapsed: Math.min(level.timeLimit, this.snapshot.elapsed + safeDt) };
    const proximity = minimumDistanceToBeams(pose.segments, this.activeBeams);
    const proximityScore = clamp(1 - proximity.distance / 0.14, 0, 1);
    this.snapshot = {
      ...this.snapshot,
      proximity: proximityScore,
      nearestBeamId: proximity.beamId,
      message: proximityScore > 0.72 ? 'PROXIMIDAD CRÍTICA' : proximityScore > 0.44 ? 'Alerta de proximidad' : 'Ruta estable.',
    };

    const hits = detectCollisions(pose.segments, this.activeBeams, this.tolerance, this.minimumConfidence);
    if (hits.length > 0) {
      this.collisionStreak += 1;
      const decisive = this.collisionStreak >= 2 || hits[0].penetration > this.tolerance * 1.8;
      if (decisive && this.collisionCooldown <= 0) {
        this.registerCollision(now, hits[0].beamId);
        return;
      }
    } else {
      this.collisionStreak = 0;
    }

    const checkpoint = this.checkpointSystem.update(pose.center, level.checkpoints);
    if (checkpoint) {
      this.snapshot = { ...this.snapshot, score: this.snapshot.score + 150, message: `${checkpoint.label} confirmado.` };
      this.options.onEvent?.({ type: 'checkpoint', message: `${checkpoint.label} confirmado.`, score: this.snapshot.score });
    }

    if (this.snapshot.elapsed >= level.timeLimit) {
      this.snapshot = { ...this.snapshot, status: 'results', message: 'Tiempo agotado. Recalibra y vuelve a entrar.' };
      this.options.onEvent?.({ type: 'results', message: this.snapshot.message, score: this.snapshot.score });
      return;
    }

    if (pose.center && this.checkpointSystem.getState(level.checkpoints.length).reached >= level.checkpoints.length && distance(pose.center, level.goal) <= level.goalRadius) {
      this.registerLevelComplete(now);
    }
    this.lastUpdateAt = now;
  }

  public snapshotForRender(now = performance.now()): GameSnapshot {
    if (this.snapshot.status === 'active' && this.lastUpdateAt > 0 && now - this.lastUpdateAt > 1200) {
      return { ...this.snapshot, trackingLost: true };
    }
    return { ...this.snapshot, checkpoints: { ...this.snapshot.checkpoints } };
  }

  public getLevel(): LevelDefinition {
    return this.levelManager.current();
  }

  public getBeams(): readonly ActiveBeam[] {
    return this.activeBeams;
  }

  public getTotalLevels(): number {
    return this.levelManager.total;
  }

  private registerCollision(now: number, beamId: string): void {
    const lives = Math.max(0, this.snapshot.lives - 1);
    const nextStatus = lives === 0 ? 'results' : 'impact';
    this.snapshot = {
      ...this.snapshot,
      status: nextStatus,
      lives,
      collisions: this.snapshot.collisions + 1,
      score: Math.max(0, this.snapshot.score - 100),
      impactUntil: now + 420,
      message: lives === 0 ? 'Sin vidas. La sala queda bloqueada.' : `Impacto en ${beamId}. Vida −1.`,
    };
    this.collisionCooldown = 1.35;
    this.collisionStreak = 0;
    this.options.onEvent?.({ type: 'collision', message: this.snapshot.message, score: this.snapshot.score });
    if (lives === 0) this.options.onEvent?.({ type: 'results', message: this.snapshot.message, score: this.snapshot.score });
  }

  private registerLevelComplete(now: number): void {
    const next = this.levelManager.currentIndex() + 1;
    const nextStatus = next >= this.levelManager.total ? 'results' : 'transition';
    this.snapshot = {
      ...this.snapshot,
      status: nextStatus,
      score: this.snapshot.score + 500,
      goalReached: true,
      transitionUntil: now + 1800,
      message: nextStatus === 'results' ? 'Laberinto completado. Salida autorizada.' : 'Nivel despejado. Preparando la siguiente cámara…',
    };
    this.options.onEvent?.({ type: 'levelComplete', message: this.snapshot.message, score: this.snapshot.score });
    if (nextStatus === 'results') this.options.onEvent?.({ type: 'results', message: this.snapshot.message, score: this.snapshot.score });
  }

  private enterNextLevel(now: number): void {
    const level = this.levelManager.advance();
    if (!level) {
      this.snapshot = { ...this.snapshot, status: 'results', message: 'Laberinto completado. Salida autorizada.' };
      return;
    }
    this.checkpointSystem.reset();
    this.activeBeams = this.beamSystem.evaluate(level, 0);
    this.collisionCooldown = 0;
    this.collisionStreak = 0;
    this.snapshot = {
      ...this.makeSnapshot('active', level),
      score: this.snapshot.score,
      collisions: this.snapshot.collisions,
      lives: level.lives,
      message: `Nivel ${level.number}: ${level.name}`,
    };
    this.lastUpdateAt = now;
  }

  private makeSnapshot(status: GameSnapshot['status'], level: LevelDefinition): GameSnapshot {
    return {
      status,
      levelIndex: level.number - 1,
      levelNumber: level.number,
      levelName: level.name,
      levelSubtitle: level.subtitle,
      lives: level.lives,
      maxLives: level.lives,
      elapsed: 0,
      timeLimit: level.timeLimit,
      score: 0,
      collisions: 0,
      proximity: 0,
      nearestBeamId: null,
      checkpoints: this.checkpointSystem.getState(level.checkpoints.length),
      goalReached: false,
      impactUntil: 0,
      transitionUntil: 0,
      message: status === 'idle' ? 'Calibra tu espacio para iniciar.' : 'Ruta estable.',
      trackingLost: false,
    };
  }

  public static formatSnapshot(snapshot: GameSnapshot): { timer: string; checkpointLabel: string } {
    return {
      timer: formatTime(Math.max(0, snapshot.timeLimit - snapshot.elapsed)),
      checkpointLabel: `${snapshot.checkpoints.reached}/${snapshot.checkpoints.total}`,
    };
  }
}
