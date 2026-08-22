import { AudioEngine } from '../audio/AudioEngine';
import { loadSettings, saveSettings } from '../core/config';
import type { AppPhase, AppSettings, BodyPose, CalibrationProfile, GameEvent, TrackingSource, VisionMetrics } from '../core/types';
import { GameEngine } from '../domain/GameEngine';
import { LabyrinthRenderer } from '../rendering/LabyrinthRenderer';
import { PoseTracker } from '../vision/PoseTracker';
import { AppStateMachine } from './AppState';
import { AppShell } from '../ui/AppShell';
import { CalibrationOverlay } from '../ui/CalibrationOverlay';

export class AppController {
  private readonly settings: AppSettings;
  private readonly shell: AppShell;
  private readonly state = new AppStateMachine();
  private readonly audio = new AudioEngine();
  private readonly tracker: PoseTracker;
  private readonly game: GameEngine;
  private readonly renderer: LabyrinthRenderer;
  private readonly calibration: CalibrationOverlay;
  private pose: BodyPose | null = null;
  private metrics: VisionMetrics = {
    source: 'idle',
    fps: 0,
    inferenceMs: 0,
    resultAgeMs: 0,
    processedFrames: 0,
    skippedFrames: 0,
    confidence: 0,
    workerReady: false,
    error: '',
  };
  private source: TrackingSource | null = null;
  private animationFrame = 0;
  private lastFrame = 0;
  private resultsShown = false;

  public constructor(root: HTMLElement) {
    this.settings = loadSettings();
    this.shell = new AppShell(root, this.settings);
    this.renderer = new LabyrinthRenderer(this.shell.canvas);
    this.tracker = new PoseTracker(
      { minConfidence: this.settings.minConfidence, smoothing: this.settings.smoothing, mirror: this.settings.mirror },
      {
        onPose: (pose) => { this.pose = pose; },
        onMetrics: (metrics) => { this.metrics = metrics; },
        onStatus: (message) => this.shell.setCameraStatus(message, this.source === 'camera'),
      },
    );
    this.game = new GameEngine({
      tolerance: this.settings.sensitivity,
      minimumConfidence: this.settings.minConfidence,
      onEvent: (event) => this.handleGameEvent(event),
    });
    this.calibration = new CalibrationOverlay(this.shell.modalRoot, {
      onComplete: (profile) => this.completeCalibration(profile),
      onCancel: () => this.cancelCalibration(),
    });
    this.bindShell();
    this.shell.setPhase('permission');
    this.shell.showWelcome();
    this.lastFrame = performance.now();
    this.animationFrame = window.requestAnimationFrame((time) => this.frame(time));
    window.addEventListener('resize', () => this.renderer.resize(), { passive: true });
  }

  private bindShell(): void {
    this.shell.bind({
      onCamera: () => { void this.startCamera(); },
      onReplay: () => this.startReplay(),
      onStart: () => this.startGame(),
      onPause: () => this.pauseGame(),
      onResume: () => this.resumeGame(),
      onRestart: () => this.restartGame(),
      onCalibrate: () => this.beginCalibration(),
      onReset: () => this.resetToWelcome(),
      onSettings: (partial) => this.updateSettings(partial),
      onDiagnostics: (enabled) => this.updateSettings({ diagnostics: enabled }),
    });
  }

  private async startCamera(): Promise<void> {
    this.resultsShown = false;
    this.transition('loading');
    this.shell.clearModal();
    this.shell.setCameraStatus('Solicitando permiso…');
    try {
      await this.tracker.startCamera(this.shell.video, this.settings.resolution);
      this.source = 'camera';
      this.shell.toggleCamera(true);
      this.shell.setCameraStatus('Cámara local activa', true);
      this.beginCalibration();
    } catch (error) {
      this.source = null;
      this.transition('error');
      this.shell.toggleCamera(false);
      this.shell.setCameraStatus('Sin fuente activa');
      this.shell.showError(this.cameraErrorMessage(error));
    }
  }

  private startReplay(): void {
    this.resultsShown = false;
    this.tracker.startReplay();
    this.source = 'replay';
    this.shell.toggleCamera(false);
    this.shell.setCameraStatus('Replay determinista activo', true);
    this.beginCalibration();
  }

  private beginCalibration(): void {
    if (!this.source) {
      this.shell.showWelcome();
      this.transition('permission');
      return;
    }
    this.transition('calibration');
    this.shell.clearModal();
    this.calibration.show(this.source, this.settings.mirror);
  }

  private completeCalibration(profile: CalibrationProfile): void {
    this.tracker.setCalibration(profile);
    this.game.reset();
    this.calibration.hide();
    this.resultsShown = false;
    this.transition('ready');
    this.shell.showReady();
    this.shell.toastMessage(`${profile.sampleCount} muestras · área jugable calibrada`, 'success');
  }

  private cancelCalibration(): void {
    this.calibration.hide();
    if (this.source) {
      this.transition('permission');
      this.shell.showWelcome();
    } else {
      this.transition('permission');
      this.shell.showWelcome();
    }
  }

  private startGame(): void {
    void this.audio.unlock().then(() => this.audio.startAmbient());
    this.game.start();
    this.resultsShown = false;
    this.shell.clearModal();
    this.transition('active');
  }

  private pauseGame(): void {
    if (this.state.phase !== 'active' && this.state.phase !== 'degradedTracking') return;
    this.game.pause();
    this.transition('paused');
    this.shell.showPaused();
  }

  private resumeGame(): void {
    this.game.resume();
    this.shell.clearModal();
    this.transition('active');
  }

  private restartGame(): void {
    if (this.source === 'replay') this.tracker.startReplay();
    this.game.reset();
    this.game.start();
    this.resultsShown = false;
    this.shell.clearModal();
    this.transition('active');
  }

  private resetToWelcome(): void {
    void this.tracker.stop();
    this.source = null;
    this.pose = null;
    this.game.reset();
    this.shell.toggleCamera(false);
    this.shell.setCameraStatus('Sin fuente activa');
    this.shell.setPhase('permission');
    this.state.transition('permission');
    this.shell.showWelcome();
  }

  private updateSettings(partial: Partial<AppSettings>): void {
    Object.assign(this.settings, partial);
    saveSettings(this.settings);
    this.shell.setSettings(this.settings);
    this.tracker.setOptions({ minConfidence: this.settings.minConfidence, smoothing: this.settings.smoothing, mirror: this.settings.mirror });
    this.game.setCollisionSettings(this.settings.sensitivity, this.settings.minConfidence);
    this.audio.setVolume(this.settings.volume);
    this.audio.setEnabled(this.settings.volume > 0);
  }

  private frame(now: number): void {
    const dt = Math.min(0.1, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.tracker.update(now);
    const currentPhase = this.state.phase;
    if (currentPhase === 'calibration') this.calibration.update(this.pose, now);
    if (currentPhase === 'active' || currentPhase === 'degradedTracking') {
      const before = this.pose?.status ?? 'lost';
      this.game.update(this.pose, dt, now);
      const afterSnapshot = this.game.snapshotForRender(now);
      if (afterSnapshot.status === 'results' && !this.resultsShown) this.presentResults();
      if (before === 'lost' || before === 'degraded') {
        if (this.state.phase === 'active') this.transition('degradedTracking');
      } else if (this.state.phase === 'degradedTracking' && afterSnapshot.status !== 'results') {
        this.transition('active');
        this.shell.toastMessage('Tracking recuperado', 'success');
      }
      this.audio.updateProximity(afterSnapshot.proximity, this.settings.reducedMotion);
    }
    const snapshot = this.game.snapshotForRender(now);
    this.shell.setPhase(this.state.phase);
    this.shell.setTracking(this.pose);
    this.shell.setHud(snapshot, this.metrics);
    this.renderer.render({
      now,
      phase: this.state.phase,
      level: this.game.getLevel(),
      beams: this.game.getBeams(),
      game: snapshot,
      pose: this.pose,
      metrics: this.metrics,
      reducedMotion: this.settings.reducedMotion,
      diagnostics: this.settings.diagnostics,
    });
    this.animationFrame = window.requestAnimationFrame((time) => this.frame(time));
  }

  private handleGameEvent(event: GameEvent): void {
    if (event.type === 'collision') {
      this.audio.impact();
      this.shell.toastMessage(event.message, 'warning');
    } else if (event.type === 'checkpoint') {
      this.audio.checkpoint();
      this.shell.toastMessage(event.message, 'success');
    } else if (event.type === 'levelComplete') {
      this.audio.exit();
      this.shell.toastMessage(event.message, 'success');
    } else if (event.type === 'results') {
      this.presentResults();
    }
  }

  private presentResults(): void {
    if (this.resultsShown) return;
    this.resultsShown = true;
    this.transition('results');
    this.shell.showResults(this.game.snapshotForRender());
  }

  private transition(next: AppPhase): void {
    try {
      this.state.transition(next);
    } catch {
      // A visual phase can lag one frame behind the engine; keeping the last safe state is preferable to breaking the loop.
      return;
    }
    this.shell.setPhase(this.state.phase);
  }

  private cameraErrorMessage(error: unknown): string {
    if (error instanceof DOMException && error.name === 'NotAllowedError') return 'El permiso fue rechazado o quedó bloqueado. Revisa el icono de cámara del navegador.';
    if (error instanceof DOMException && error.name === 'NotFoundError') return 'No encontramos una cámara disponible. Conecta una o usa Replay.';
    if (error instanceof Error) return error.message;
    return 'El dispositivo no pudo abrir la cámara. Puedes continuar en Replay.';
  }

  public destroy(): void {
    window.cancelAnimationFrame(this.animationFrame);
    void this.tracker.stop();
    this.audio.dispose();
  }
}
