import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import type { RawLandmark } from '../core/types';

interface InitMessage {
  type: 'init';
  modelUrl: string;
  wasmUrl: string;
}

interface FrameMessage {
  type: 'frame';
  bitmap: ImageBitmap;
  timestamp: number;
}

type WorkerRequest = InitMessage | FrameMessage;

interface WorkerReply {
  type: 'ready' | 'result' | 'error';
  timestamp?: number;
  poseLandmarks?: RawLandmark[][];
  message?: string;
  delegate?: string;
}

interface WorkerScope {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerReply) => void;
}

const scope = self as unknown as WorkerScope;
let poseLandmarker: PoseLandmarker | null = null;
let activeModelUrl = '';

async function initialize(modelUrl: string, wasmUrl: string): Promise<void> {
  if (poseLandmarker && activeModelUrl === modelUrl) return;
  const vision = await FilesetResolver.forVisionTasks(wasmUrl);
  const options = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: modelUrl, delegate },
    runningMode: 'VIDEO' as const,
    numPoses: 1,
    minPoseDetectionConfidence: 0.48,
    minPosePresenceConfidence: 0.38,
    minTrackingConfidence: 0.42,
  });
  try {
    poseLandmarker = await PoseLandmarker.createFromOptions(vision, options('GPU'));
  } catch {
    poseLandmarker = await PoseLandmarker.createFromOptions(vision, options('CPU'));
  }
  activeModelUrl = modelUrl;
}

scope.onmessage = async (event: MessageEvent<WorkerRequest>): Promise<void> => {
  const data = event.data;
  try {
    if (data.type === 'init') {
      await initialize(data.modelUrl, data.wasmUrl);
      scope.postMessage({ type: 'ready', delegate: 'GPU/CPU fallback' });
      return;
    }
    if (data.type !== 'frame' || !poseLandmarker) return;
    const result = poseLandmarker.detectForVideo(data.bitmap, data.timestamp);
    data.bitmap.close();
    scope.postMessage({
      type: 'result',
      timestamp: data.timestamp,
      poseLandmarks: (result.landmarks ?? []) as RawLandmark[][],
    });
  } catch (error) {
    data.type === 'frame' && data.bitmap.close();
    scope.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : 'Error desconocido en el Worker de visión.',
    });
  }
};
