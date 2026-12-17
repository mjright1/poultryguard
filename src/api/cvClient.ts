import type {
  EggBatch,
  EggCollectionZone,
  VisionFramePreview,
  VisionMode,
  VisionProcessingStatus,
  VisionSession,
} from './types';
import { makeRecordId } from '../utils/records';
import { runBrowserVisionInference } from './browserVision';

export interface CVModelStatus {
  mode: VisionMode;
  model_available: boolean;
  model_version: string;
  backend: string;
  weights_path: string | null;
  status_message: string;
}

export interface CVServiceHealth {
  reachable: boolean;
  service: string;
  opencv_available: boolean;
  ultralytics_available: boolean;
  models: CVModelStatus[];
  error?: string;
}

interface RawCVSession {
  id: string;
  mode: VisionMode;
  farm_id: string;
  farm_name: string;
  house_id: string;
  house_name: string;
  video_source: string;
  source_type: 'recorded_upload' | 'live_camera_prep';
  created_at: string;
  model_version: string;
  model_available: boolean;
  processing_status: VisionProcessingStatus;
  status_message: string;
  original_detected_count: number | null;
  uncertain_detections: number;
  reviewed_count: number | null;
  reviewer: string | null;
  reviewed_at: string | null;
  average_confidence: number | null;
  collection_zone?: {
    x: number;
    y: number;
    width: number;
    height: number;
    counting_line_y: number;
  } | null;
  sample_frames?: Array<{
    frame_index: number;
    timestamp_sec: number;
    boxes: Array<{
      track_id: string;
      label: string;
      confidence: number;
      x: number;
      y: number;
      width: number;
      height: number;
      uncertain: boolean;
      crossed_line?: boolean;
    }>;
  }>;
}

const viteEnv = import.meta.env as Record<string, string | undefined>;
export const CV_API_BASE =
  (viteEnv.VITE_CV_API_URL || viteEnv.VITE_API_URL || viteEnv.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '') ||
  'http://localhost:8000';

function mapSampleFrames(raw: RawCVSession['sample_frames']): VisionFramePreview[] {
  if (!raw) return [];
  return raw.map((f) => ({
    frameIndex: f.frame_index,
    timestampSec: f.timestamp_sec,
    boxes: f.boxes.map((b) => ({
      trackId: b.track_id,
      label: b.label,
      confidence: b.confidence,
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height,
      uncertain: b.uncertain,
      crossedLine: b.crossed_line,
    })),
  }));
}

function mapRawSession(raw: RawCVSession, flockId?: string, eggGrade?: EggBatch['grade']): VisionSession {
  return {
    id: raw.id,
    mode: raw.mode,
    farmId: raw.farm_id,
    farmName: raw.farm_name,
    houseId: raw.house_id,
    houseName: raw.house_name,
    flockId,
    createdAt: raw.created_at,
    videoSource: raw.video_source,
    sourceType: raw.source_type,
    modelVersion: raw.model_version,
    modelAvailable: raw.model_available,
    originalDetectedCount: raw.original_detected_count,
    reviewedCount: raw.reviewed_count,
    uncertainDetections: raw.uncertain_detections,
    reviewer: raw.reviewer,
    reviewedAt: raw.reviewed_at,
    processingStatus: raw.processing_status,
    statusMessage: raw.status_message,
    averageConfidence: raw.average_confidence,
    collectionZone: raw.collection_zone
      ? {
          x: raw.collection_zone.x,
          y: raw.collection_zone.y,
          width: raw.collection_zone.width,
          height: raw.collection_zone.height,
          countingLineY: raw.collection_zone.counting_line_y,
        }
      : undefined,
    sampleFrames: mapSampleFrames(raw.sample_frames),
    postedToEggLedger: false,
    postedEggBatchId: null,
    eggGrade,
  };
}

export async function fetchCVHealth(): Promise<CVServiceHealth> {
  try {
    const res = await fetch(`${CV_API_BASE}/cv/v1/health`);
    if (!res.ok) {
      return {
        reachable: false,
        service: 'flockora-cv-service',
        opencv_available: false,
        ultralytics_available: false,
        models: [],
        error: `CV service returned HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as {
      service: string;
      opencv_available: boolean;
      ultralytics_available: boolean;
      models: CVModelStatus[];
    };
    return {
      reachable: true,
      service: data.service,
      opencv_available: data.opencv_available,
      ultralytics_available: data.ultralytics_available,
      models: data.models,
    };
  } catch {
    return {
      reachable: false,
      service: 'flockora-cv-service',
      opencv_available: false,
      ultralytics_available: false,
      models: [],
      error: `CV service unreachable at ${CV_API_BASE}. Start the Python FastAPI CV service to run live inference.`,
    };
  }
}

export interface SubmitVisionParams {
  mode: VisionMode;
  farmId: string;
  farmName: string;
  houseId: string;
  houseName: string;
  flockId?: string;
  videoSource: string;
  sourceType: 'recorded_upload' | 'live_camera_prep';
  file: File | null;
  liveCanvas?: HTMLCanvasElement | null;
  collectionZone?: EggCollectionZone;
  eggGrade?: EggBatch['grade'];
}

export async function submitVisionSession(params: SubmitVisionParams): Promise<VisionSession> {
  const form = new FormData();
  form.append('farm_id', params.farmId);
  form.append('farm_name', params.farmName);
  form.append('house_id', params.houseId);
  form.append('house_name', params.houseName);
  form.append('video_source', params.videoSource);
  form.append('source_type', params.sourceType);
  if (params.file) {
    form.append('video', params.file);
  }
  if (params.mode === 'egg_vision' && params.collectionZone) {
    form.append(
      'collection_zone_json',
      JSON.stringify({
        x: params.collectionZone.x,
        y: params.collectionZone.y,
        width: params.collectionZone.width,
        height: params.collectionZone.height,
        counting_line_y: params.collectionZone.countingLineY,
      }),
    );
  }

  const endpoint = params.mode === 'flock_vision' ? '/cv/v1/flock/analyze' : '/cv/v1/egg/analyze';
  try {
    const res = await fetch(`${CV_API_BASE}${endpoint}`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || `HTTP ${res.status}`);
    }
    const raw = (await res.json()) as RawCVSession;
    return mapRawSession(raw, params.flockId, params.eggGrade);
  } catch (err) {
    // Fallback to genuine in-browser TensorFlow.js COCO-SSD / Canvas contour detector when a media source is available
    if (params.file || params.liveCanvas) {
      const browserResult = await runBrowserVisionInference({
        mode: params.mode,
        file: params.file,
        liveCanvas: params.liveCanvas,
        collectionZone: params.collectionZone,
      });
      if (browserResult.available) {
        return {
          id: makeRecordId('cv-browser'),
          mode: params.mode,
          farmId: params.farmId,
          farmName: params.farmName,
          houseId: params.houseId,
          houseName: params.houseName,
          flockId: params.flockId,
          createdAt: new Date().toISOString(),
          videoSource: params.videoSource,
          sourceType: params.sourceType,
          modelVersion: browserResult.modelVersion,
          modelAvailable: true,
          originalDetectedCount: browserResult.detectedCount,
          reviewedCount: null,
          uncertainDetections: browserResult.uncertainDetections,
          reviewer: null,
          reviewedAt: null,
          processingStatus: 'awaiting_review',
          statusMessage: browserResult.statusMessage,
          averageConfidence: browserResult.averageConfidence,
          collectionZone: params.collectionZone,
          sampleFrames: browserResult.sampleFrames,
          uniqueTrackedIdsCount: browserResult.uniqueTrackedIdsCount,
          duplicatePreventedCount: browserResult.duplicatePreventedCount,
          processingMs: browserResult.processingMs,
          postedToEggLedger: false,
          postedEggBatchId: null,
          eggGrade: params.eggGrade,
        };
      }
    }

    // Offline/unreachable CV service with no decodable browser frame: honest awaiting-service session
    return {
      id: makeRecordId('cv-local'),
      mode: params.mode,
      farmId: params.farmId,
      farmName: params.farmName,
      houseId: params.houseId,
      houseName: params.houseName,
      flockId: params.flockId,
      createdAt: new Date().toISOString(),
      videoSource: params.videoSource,
      sourceType: params.sourceType,
      modelVersion: 'awaiting-service',
      modelAvailable: false,
      originalDetectedCount: null,
      reviewedCount: null,
      uncertainDetections: 0,
      reviewer: null,
      reviewedAt: null,
      processingStatus: 'service_offline',
      statusMessage: `Python CV service unavailable (${err instanceof Error ? err.message : 'offline'}). Video queued locally without fabricated detections; human count verification remains available.`,
      averageConfidence: null,
      collectionZone: params.collectionZone,
      sampleFrames: [],
      postedToEggLedger: false,
      postedEggBatchId: null,
      eggGrade: params.eggGrade,
    };
  }
}

export async function postSessionReviewToCVService(
  sessionId: string,
  reviewedCount: number,
  reviewer: string,
): Promise<void> {
  if (sessionId.startsWith('cv-local-') || sessionId.startsWith('cv-browser-')) return;
  try {
    await fetch(`${CV_API_BASE}/cv/v1/sessions/${encodeURIComponent(sessionId)}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewed_count: reviewedCount, reviewer }),
    });
  } catch {
    // Local FarmState review remains persisted even when the CV backend is offline.
  }
}
