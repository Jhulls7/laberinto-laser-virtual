import type { BodyLandmark, BodyPose, BodySegment, CalibrationProfile, Point, RawLandmark, Rect, TrackingSource } from '../core/types';
import { clamp, distance } from '../utils/math';
import { TemporalPointSmoother } from '../utils/smoothing';
import { BODY_SEGMENTS, isFiniteLandmark, landmarkConfidence } from './landmarks';

export interface SegmentExtractorOptions {
  minConfidence: number;
  smoothing: number;
  mirror: boolean;
}

const IDENTITY_CALIBRATION: CalibrationProfile = {
  left: 0,
  top: 0,
  right: 1,
  bottom: 1,
  mirror: true,
  sampleCount: 0,
  createdAt: 0,
};

function emptyPose(timestamp: number, source: TrackingSource): BodyPose {
  return {
    landmarks: [],
    segments: [],
    center: null,
    bounds: null,
    confidence: 0,
    valid: false,
    status: 'lost',
    timestamp,
    source,
  };
}

function calculateBounds(points: BodyLandmark[]): Rect | null {
  if (!points.length) return null;
  let left = points[0].point.x;
  let right = points[0].point.x;
  let top = points[0].point.y;
  let bottom = points[0].point.y;
  for (let index = 1; index < points.length; index += 1) {
    const point = points[index].point;
    left = Math.min(left, point.x);
    right = Math.max(right, point.x);
    top = Math.min(top, point.y);
    bottom = Math.max(bottom, point.y);
  }
  return { left, top, right, bottom };
}

export class BodySegmentExtractor {
  private readonly smoother: TemporalPointSmoother;
  private options: SegmentExtractorOptions;
  private calibration: CalibrationProfile = IDENTITY_CALIBRATION;
  private previousTimestamp = 0;

  public constructor(options: SegmentExtractorOptions) {
    this.options = { ...options };
    this.smoother = new TemporalPointSmoother(options.smoothing);
  }

  public setOptions(options: Partial<SegmentExtractorOptions>): void {
    this.options = { ...this.options, ...options };
  }

  public setCalibration(calibration: CalibrationProfile): void {
    this.calibration = calibration;
    this.smoother.clear();
  }

  public reset(): void {
    this.smoother.clear();
    this.previousTimestamp = 0;
  }

  public extract(rawLandmarks: RawLandmark[], timestamp: number, source: TrackingSource): BodyPose {
    const safeTimestamp = Number.isFinite(timestamp) ? timestamp : performance.now();
    const dt = this.previousTimestamp > 0 ? clamp((safeTimestamp - this.previousTimestamp) / 1000, 1 / 120, 0.2) : 1 / 30;
    this.previousTimestamp = safeTimestamp;
    if (!rawLandmarks.length) return emptyPose(safeTimestamp, source);

    const landmarks: BodyLandmark[] = [];
    for (let id = 0; id < rawLandmarks.length; id += 1) {
      const raw = rawLandmarks[id];
      const confidence = landmarkConfidence(raw);
      if (!isFiniteLandmark(raw) || confidence < this.options.minConfidence) continue;
      const point = this.mapPoint(raw, this.calibration);
      const smoothed = this.smoother.update(id, point, dt, this.options.smoothing);
      landmarks.push({ id, point: smoothed, confidence });
    }

    if (!landmarks.length) return emptyPose(safeTimestamp, source);
    const byId = new Map<number, BodyLandmark>();
    for (const landmark of landmarks) byId.set(landmark.id, landmark);

    const segments: BodySegment[] = [];
    for (const [id, startId, endId] of BODY_SEGMENTS) {
      const start = byId.get(startId);
      const end = byId.get(endId);
      if (!start || !end) continue;
      segments.push({
        id,
        startId,
        endId,
        a: start.point,
        b: end.point,
        confidence: Math.min(start.confidence, end.confidence),
      });
    }

    const center = this.getCenter(byId);
    const confidence = this.averageConfidence(landmarks);
    const status = segments.length >= 5 && confidence >= this.options.minConfidence + 0.06
      ? 'tracking'
      : segments.length > 0
        ? 'degraded'
        : 'lost';
    return {
      landmarks,
      segments,
      center,
      bounds: calculateBounds(landmarks),
      confidence,
      valid: segments.length >= 3 && confidence >= this.options.minConfidence,
      status,
      timestamp: safeTimestamp,
      source,
    };
  }

  private mapPoint(raw: RawLandmark, calibration: CalibrationProfile): Point {
    const mirror = calibration.sampleCount > 0 ? calibration.mirror : this.options.mirror;
    const x = mirror ? 1 - raw.x : raw.x;
    const width = Math.max(0.1, calibration.right - calibration.left);
    const height = Math.max(0.1, calibration.bottom - calibration.top);
    return {
      x: clamp((x - calibration.left) / width, 0, 1),
      y: clamp((raw.y - calibration.top) / height, 0, 1),
    };
  }

  private getCenter(byId: Map<number, BodyLandmark>): Point | null {
    const leftHip = byId.get(23)?.point;
    const rightHip = byId.get(24)?.point;
    if (leftHip && rightHip) return { x: (leftHip.x + rightHip.x) * 0.5, y: (leftHip.y + rightHip.y) * 0.5 };
    const leftShoulder = byId.get(11)?.point;
    const rightShoulder = byId.get(12)?.point;
    if (leftShoulder && rightShoulder) return { x: (leftShoulder.x + rightShoulder.x) * 0.5, y: (leftShoulder.y + rightShoulder.y) * 0.5 };
    return null;
  }

  private averageConfidence(landmarks: BodyLandmark[]): number {
    if (!landmarks.length) return 0;
    let sum = 0;
    for (const landmark of landmarks) sum += landmark.confidence;
    return sum / landmarks.length;
  }
}

export function calibrationFromSamples(samples: BodyPose[], mirror: boolean, now: number): CalibrationProfile {
  const usable = samples.filter((sample) => sample.bounds && sample.valid);
  if (!usable.length) {
    return { left: 0.04, top: 0.04, right: 0.96, bottom: 0.96, mirror, sampleCount: 0, createdAt: now };
  }
  let left = 1;
  let top = 1;
  let right = 0;
  let bottom = 0;
  for (const sample of usable) {
    const bounds = sample.bounds;
    if (!bounds) continue;
    left = Math.min(left, bounds.left);
    top = Math.min(top, bounds.top);
    right = Math.max(right, bounds.right);
    bottom = Math.max(bottom, bounds.bottom);
  }
  const paddingX = Math.max(0.06, (right - left) * 0.14);
  const paddingY = Math.max(0.05, (bottom - top) * 0.1);
  return {
    left: clamp(left - paddingX, 0, 0.4),
    top: clamp(top - paddingY, 0, 0.35),
    right: clamp(right + paddingX, 0.6, 1),
    bottom: clamp(bottom + paddingY, 0.65, 1),
    mirror,
    sampleCount: usable.length,
    createdAt: now,
  };
}

export function estimateBodyScale(pose: BodyPose): number {
  const shoulder = pose.segments.find((segment) => segment.id === 'shoulder-line');
  const hip = pose.segments.find((segment) => segment.id === 'hip-line');
  if (!shoulder || !hip) return 0;
  return (distance(shoulder.a, shoulder.b) + distance(hip.a, hip.b)) * 0.5;
}
