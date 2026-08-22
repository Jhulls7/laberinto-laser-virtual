import type { BodyPose, CalibrationProfile, RawLandmark, VisionMetrics } from '../core/types';
import { BodySegmentExtractor, type SegmentExtractorOptions } from './BodySegmentExtractor';
import { ReplayPoseSource } from './ReplaySource';

const TRACKING_WIDTH = 640;
const TRACKING_HEIGHT = 360;

export const POSE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
export const VISION_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';

export interface PoseTrackerCallbacks {
  onPose: (pose: BodyPose) => void;
  onMetrics: (metrics: VisionMetrics) => void;
  onStatus: (message: string) => void;
}

interface WorkerResultMessage {
  type: 'ready' | 'result' | 'error';
  timestamp?: number;
  poseLandmarks?: RawLandmark[][];
  message?: string;
  delegate?: string;
}

export class PoseTracker {
  private readonly replay = new ReplayPoseSource();
  private readonly extractor: BodySegmentExtractor;
  private readonly callbacks: PoseTrackerCallbacks;
  private video: HTMLVideoElement | null = null;
  private worker: Worker | null = null;
  private stream: MediaStream | null = null;
  private mode: 'idle' | 'camera' | 'replay' = 'idle';
  private pendingFrame = false;
  private lastVideoTime = -1;
  private lastInferenceAt = 0;
  private lastResultAt = 0;
  private previousResultAt = 0;
  private inferenceStartedAt = 0;
  private processedFrames = 0;
  private skippedFrames = 0;
  private workerReady = false;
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

  public constructor(options: SegmentExtractorOptions, callbacks: PoseTrackerCallbacks) {
    this.extractor = new BodySegmentExtractor(options);
    this.callbacks = callbacks;
  }

  public async startCamera(video: HTMLVideoElement, resolution: 'balanced' | 'performance'): Promise<void> {
    await this.stop();
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Este navegador no expone acceso a la cámara.');
    this.callbacks.onStatus('Solicitando permiso de cámara…');
    const width = resolution === 'performance' ? 480 : TRACKING_WIDTH;
    const height = resolution === 'performance' ? 270 : TRACKING_HEIGHT;
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: width, max: TRACKING_WIDTH },
        height: { ideal: height, max: TRACKING_HEIGHT },
        frameRate: { ideal: 30, max: 30 },
      },
      audio: false,
    });
    this.video = video;
    video.srcObject = this.stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    this.callbacks.onStatus('Cargando Pose Landmarker en un Web Worker…');
    await this.initializeWorker();
    this.mode = 'camera';
    this.metrics = { ...this.metrics, source: 'worker', error: '', workerReady: true };
    this.callbacks.onMetrics(this.metrics);
    this.callbacks.onStatus('Cámara lista. Completa la calibración.');
  }

  public startReplay(): void {
    void this.stop();
    this.mode = 'replay';
    this.replay.reset(performance.now());
    this.extractor.reset();
    this.metrics = {
      source: 'replay',
      fps: 30,
      inferenceMs: 0,
      resultAgeMs: 0,
      processedFrames: 0,
      skippedFrames: 0,
      confidence: 1,
      workerReady: false,
      error: '',
    };
    this.callbacks.onMetrics(this.metrics);
    this.callbacks.onStatus('Replay determinista listo. No se solicitará cámara.');
  }

  public setCalibration(calibration: CalibrationProfile): void {
    this.extractor.setCalibration(calibration);
  }

  public setOptions(options: SegmentExtractorOptions): void {
    this.extractor.setOptions(options);
  }

  public update(timestamp: number): void {
    if (this.mode === 'replay') {
      this.handleLandmarks(this.replay.sample(timestamp), timestamp, 0);
      return;
    }
    if (this.mode !== 'camera' || !this.video || !this.workerReady || this.video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    if (this.video.currentTime === this.lastVideoTime) {
      this.skippedFrames += 1;
      return;
    }
    const interval = this.metrics.source === 'worker' && this.metrics.inferenceMs > 45 ? 50 : 33;
    if (timestamp - this.lastInferenceAt < interval) {
      this.skippedFrames += 1;
      return;
    }
    this.lastVideoTime = this.video.currentTime;
    this.lastInferenceAt = timestamp;
    if (this.pendingFrame) {
      this.skippedFrames += 1;
      return;
    }
    this.pendingFrame = true;
    this.inferenceStartedAt = performance.now();
    void this.postFrame();
  }

  public getMetrics(): VisionMetrics {
    const resultAgeMs = this.lastResultAt > 0 ? Math.max(0, performance.now() - this.lastResultAt) : 0;
    return { ...this.metrics, resultAgeMs, processedFrames: this.processedFrames, skippedFrames: this.skippedFrames };
  }

  public async stop(): Promise<void> {
    this.pendingFrame = false;
    this.workerReady = false;
    this.worker?.terminate();
    this.worker = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.video) this.video.srcObject = null;
    this.video = null;
    this.mode = 'idle';
    this.extractor.reset();
    this.metrics = { ...this.metrics, source: 'idle', workerReady: false };
  }

  private async initializeWorker(): Promise<void> {
    const worker = new Worker(new URL('../workers/vision.worker.ts', import.meta.url), { type: 'module' });
    this.worker = worker;
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('El Worker de visión tardó demasiado en iniciar.')), 30000);
      worker.onmessage = (event: MessageEvent<WorkerResultMessage>) => {
        const data = event.data;
        if (data.type === 'ready') {
          window.clearTimeout(timeout);
          resolve();
        } else if (data.type === 'error') {
          window.clearTimeout(timeout);
          reject(new Error(data.message ?? 'No se pudo inicializar Pose Landmarker.'));
        }
      };
      worker.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error('El Worker de visión no pudo cargarse.'));
      };
      worker.postMessage({ type: 'init', modelUrl: POSE_MODEL_URL, wasmUrl: VISION_WASM_URL });
    });
    worker.onmessage = (event: MessageEvent<WorkerResultMessage>) => this.handleWorkerMessage(event.data);
    worker.onerror = () => {
      this.pendingFrame = false;
      this.workerReady = false;
      this.metrics = { ...this.metrics, source: 'error', workerReady: false, error: 'El Worker de visión se interrumpió.' };
      this.callbacks.onMetrics(this.metrics);
      this.callbacks.onStatus('La inferencia se interrumpió. Puedes reintentar o usar Replay.');
    };
    this.workerReady = true;
  }

  private async postFrame(): Promise<void> {
    if (!this.video || !this.worker) {
      this.pendingFrame = false;
      return;
    }
    try {
      const bitmap = await createImageBitmap(this.video, {
        resizeWidth: TRACKING_WIDTH,
        resizeHeight: TRACKING_HEIGHT,
        resizeQuality: 'medium',
      });
      this.worker.postMessage({ type: 'frame', bitmap, timestamp: this.lastInferenceAt }, [bitmap]);
    } catch {
      this.pendingFrame = false;
      this.skippedFrames += 1;
    }
  }

  private handleWorkerMessage(data: WorkerResultMessage): void {
    if (data.type === 'error') {
      this.pendingFrame = false;
      this.metrics = { ...this.metrics, error: data.message ?? 'Error de inferencia.' };
      this.callbacks.onMetrics(this.metrics);
      return;
    }
    if (data.type !== 'result' || !data.poseLandmarks || typeof data.timestamp !== 'number') return;
    this.pendingFrame = false;
    const inferenceMs = performance.now() - this.inferenceStartedAt;
    this.handleLandmarks(data.poseLandmarks[0] ?? [], data.timestamp, inferenceMs);
  }

  private handleLandmarks(rawLandmarks: RawLandmark[], timestamp: number, inferenceMs: number): void {
    const source = this.mode === 'camera' ? 'camera' : 'replay';
    const pose = this.extractor.extract(rawLandmarks, timestamp, source);
    this.callbacks.onPose(pose);
    this.processedFrames += 1;
    const now = performance.now();
    const elapsed = this.previousResultAt > 0 ? now - this.previousResultAt : 0;
    this.previousResultAt = now;
    this.lastResultAt = now;
    this.metrics = {
      source: source === 'camera' ? 'worker' : 'replay',
      fps: elapsed > 0 ? 1000 / elapsed : source === 'replay' ? 30 : 0,
      inferenceMs,
      resultAgeMs: 0,
      processedFrames: this.processedFrames,
      skippedFrames: this.skippedFrames,
      confidence: pose.confidence,
      workerReady: this.workerReady,
      error: '',
    };
    this.callbacks.onMetrics(this.metrics);
  }
}
