export type AppPhase =
  | 'loading'
  | 'permission'
  | 'calibration'
  | 'ready'
  | 'active'
  | 'paused'
  | 'degradedTracking'
  | 'error'
  | 'results';

export type TrackingSource = 'camera' | 'replay';
export type TrackingStatus = 'tracking' | 'degraded' | 'lost';
export type GameStatus = 'idle' | 'active' | 'paused' | 'impact' | 'transition' | 'results';
export type BeamPattern = 'horizontal' | 'vertical' | 'diagonal' | 'mobile' | 'pulsing' | 'safeWindow';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface RawLandmark extends Point {
  z?: number;
  visibility?: number;
  presence?: number;
}

export interface BodyLandmark {
  id: number;
  point: Point;
  confidence: number;
}

export interface BodySegment {
  id: string;
  startId: number;
  endId: number;
  a: Point;
  b: Point;
  confidence: number;
}

export interface BodyPose {
  landmarks: BodyLandmark[];
  segments: BodySegment[];
  center: Point | null;
  bounds: Rect | null;
  confidence: number;
  valid: boolean;
  status: TrackingStatus;
  timestamp: number;
  source: TrackingSource;
}

export interface CalibrationProfile {
  left: number;
  top: number;
  right: number;
  bottom: number;
  mirror: boolean;
  sampleCount: number;
  createdAt: number;
}

export interface BeamMotion {
  type: 'sinusoidal' | 'pulse';
  axis: 'x' | 'y' | 'both';
  amplitude: number;
  frequency: number;
  phase: number;
}

export interface SafeWindowConfig {
  period: number;
  openDuration: number;
  phase: number;
}

export interface BeamDefinition {
  id: string;
  label: string;
  pattern: BeamPattern;
  start: Point;
  end: Point;
  thickness: number;
  motion?: BeamMotion;
  safeWindow?: SafeWindowConfig;
}

export interface ActiveBeam extends BeamDefinition {
  start: Point;
  end: Point;
  active: boolean;
  intensity: number;
  warning: number;
}

export interface CheckpointDefinition {
  id: string;
  position: Point;
  radius: number;
  label: string;
}

export interface SafeZone {
  id: string;
  rect: Rect;
  label: string;
}

export interface LevelDefinition {
  id: string;
  number: number;
  name: string;
  subtitle: string;
  timeLimit: number;
  lives: number;
  start: Point;
  goal: Point;
  goalRadius: number;
  beams: BeamDefinition[];
  checkpoints: CheckpointDefinition[];
  safeZones: SafeZone[];
}

export interface CheckpointState {
  reached: number;
  total: number;
  lastId: string | null;
}

export interface CollisionHit {
  beamId: string;
  segmentId: string;
  distance: number;
  penetration: number;
  confidence: number;
}

export interface VisionMetrics {
  source: 'idle' | 'worker' | 'replay' | 'error';
  fps: number;
  inferenceMs: number;
  resultAgeMs: number;
  processedFrames: number;
  skippedFrames: number;
  confidence: number;
  workerReady: boolean;
  error: string;
}

export interface GameSnapshot {
  status: GameStatus;
  levelIndex: number;
  levelNumber: number;
  levelName: string;
  levelSubtitle: string;
  lives: number;
  maxLives: number;
  elapsed: number;
  timeLimit: number;
  score: number;
  collisions: number;
  proximity: number;
  nearestBeamId: string | null;
  checkpoints: CheckpointState;
  goalReached: boolean;
  impactUntil: number;
  transitionUntil: number;
  message: string;
  trackingLost: boolean;
}

export interface AppSettings {
  sensitivity: number;
  mirror: boolean;
  resolution: 'balanced' | 'performance';
  minConfidence: number;
  smoothing: number;
  volume: number;
  reducedMotion: boolean;
  diagnostics: boolean;
}

export interface GameEvent {
  type: 'collision' | 'checkpoint' | 'levelComplete' | 'results' | 'impactEnded';
  message: string;
  score: number;
}
