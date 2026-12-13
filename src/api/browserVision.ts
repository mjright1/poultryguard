import { SessionObjectTracker, type RawDetectionBox } from './sessionTracker';
import type { EggCollectionZone, VisionBoundingBox, VisionFramePreview, VisionMode } from './types';

interface CocoPrediction {
  bbox: [number, number, number, number];
  class: string;
  score: number;
}

interface CocoModel {
  detect: (input: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement, maxNumBoxes?: number, minScore?: number) => Promise<CocoPrediction[]>;
}

let cachedModelPromise: Promise<CocoModel | null> | null = null;

async function loadCocoModel(): Promise<CocoModel | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (!cachedModelPromise) {
    cachedModelPromise = (async () => {
      try {
        const tf = await import('@tensorflow/tfjs');
        await tf.ready();
        const coco = await import('@tensorflow-models/coco-ssd');
        return (await coco.load({ base: 'mobilenet_v2' })) as unknown as CocoModel;
      } catch {
        return null;
      }
    })();
  }
  return cachedModelPromise;
}

function detectEggBlobsOnCanvas(
  canvas: HTMLCanvasElement,
  zone: EggCollectionZone,
): RawDetectionBox[] {
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  const w = canvas.width;
  const h = canvas.height;
  if (w < 16 || h < 16) return [];

  let pixels: Uint8ClampedArray;
  try {
    pixels = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return [];
  }

  // Downsampled grid scan for bright/warm ovoid shell clusters inside the collection zone
  const step = Math.max(2, Math.floor(Math.min(w, h) / 140));
  const cols = Math.floor(w / step);
  const rows = Math.floor(h / step);
  const mask = new Uint8Array(cols * rows);

  const zxMin = Math.floor(zone.x * cols);
  const zxMax = Math.ceil((zone.x + zone.width) * cols);
  const zyMin = Math.floor(zone.y * rows);
  const zyMax = Math.ceil((zone.y + zone.height) * rows);

  for (let r = zyMin; r < zyMax; r += 1) {
    for (let c = zxMin; c < zxMax; c += 1) {
      const px = Math.min(w - 1, c * step);
      const py = Math.min(h - 1, r * step);
      const idx = (py * w + px) * 4;
      const red = pixels[idx] ?? 0;
      const green = pixels[idx + 1] ?? 0;
      const blue = pixels[idx + 2] ?? 0;
      const lum = 0.299 * red + 0.587 * green + 0.114 * blue;
      // White or warm-tan shell highlight (bright & warm/neutral low saturation blue difference)
      const isWhiteEgg = lum > 188 && Math.abs(red - blue) < 42;
      const isBrownEgg = lum > 115 && red > green + 10 && green > blue + 8 && (red - blue) < 95;
      if (isWhiteEgg || isBrownEgg) {
        mask[r * cols + c] = 1;
      }
    }
  }

  const visited = new Uint8Array(cols * rows);
  const boxes: RawDetectionBox[] = [];
  const stack: number[] = [];

  for (let r = zyMin; r < zyMax; r += 1) {
    for (let c = zxMin; c < zxMax; c += 1) {
      const start = r * cols + c;
      if (!mask[start] || visited[start]) continue;

      let minC = c;
      let maxC = c;
      let minR = r;
      let maxR = r;
      let area = 0;
      visited[start] = 1;
      stack.push(start);

      while (stack.length > 0) {
        const cur = stack.pop()!;
        const cr = Math.floor(cur / cols);
        const cc = cur % cols;
        area += 1;
        if (cc < minC) minC = cc;
        if (cc > maxC) maxC = cc;
        if (cr < minR) minR = cr;
        if (cr > maxR) maxR = cr;

        const neighbors = [cur - 1, cur + 1, cur - cols, cur + cols];
        for (const n of neighbors) {
          if (n >= 0 && n < cols * rows && mask[n] && !visited[n]) {
            visited[n] = 1;
            stack.push(n);
          }
        }
      }

      const bw = (maxC - minC + 1) * step;
      const bh = (maxR - minR + 1) * step;
      const aspect = bw / Math.max(1, bh);
      const areaFraction = (bw * bh) / (w * h);
      if (area >= 6 && areaFraction >= 0.0012 && areaFraction <= 0.18 && aspect >= 0.45 && aspect <= 2.1) {
        boxes.push({
          label: 'egg_candidate',
          confidence: Math.min(0.92, 0.58 + areaFraction * 2.5),
          x: (minC * step) / w,
          y: (minR * step) / h,
          width: bw / w,
          height: bh / h,
          uncertain: area < 12,
        });
      }
    }
  }
  return boxes.slice(0, 80);
}

async function renderSourceToCanvas(file: File): Promise<{ canvases: Array<{ canvas: HTMLCanvasElement; timestampSec: number }> }> {
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith('image/')) {
      const img = new Image();
      img.src = url;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image decode failed'));
      });
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(720, Math.max(160, img.naturalWidth || 640));
      canvas.height = Math.min(480, Math.max(120, Math.round((canvas.width * (img.naturalHeight || 480)) / Math.max(1, img.naturalWidth || 640))));
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      return { canvases: [{ canvas, timestampSec: 0 }] };
    }

    // Video frame extraction (up to 4 keyframes)
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Video decode timed out')), 4000);
      video.onloadeddata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Video decode failed'));
      };
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2;
    const sampleTimes = [0.1, duration * 0.35, duration * 0.65, Math.max(0.2, duration - 0.2)];
    const uniqueTimes = Array.from(new Set(sampleTimes.map((t) => Number(t.toFixed(2))))).slice(0, 4);
    const canvases: Array<{ canvas: HTMLCanvasElement; timestampSec: number }> = [];

    for (const sec of uniqueTimes) {
      video.currentTime = sec;
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        video.onseeked = done;
        setTimeout(done, 450);
      });
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(720, video.videoWidth || 640);
      canvas.height = Math.min(480, video.videoHeight || 360);
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvases.push({ canvas, timestampSec: sec });
    }
    return { canvases };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export interface BrowserVisionAnalysis {
  available: boolean;
  modelVersion: string;
  detectedCount: number | null;
  uncertainDetections: number;
  averageConfidence: number | null;
  uniqueTrackedIdsCount: number;
  duplicatePreventedCount: number;
  processingMs: number;
  sampleFrames: VisionFramePreview[];
  statusMessage: string;
}

export async function detectLiveCanvasFrame(params: {
  mode: VisionMode;
  canvas: HTMLCanvasElement;
  zone: EggCollectionZone;
  tracker: SessionObjectTracker;
}): Promise<{ boxes: VisionBoundingBox[]; modelVersion: string; latencyMs: number }> {
  const start = performance.now();
  if (params.mode === 'flock_vision') {
    const model = await loadCocoModel();
    if (!model) {
      return { boxes: [], modelVersion: 'awaiting-model', latencyMs: Math.round(performance.now() - start) };
    }
    const preds = await model.detect(params.canvas, 35, 0.18);
    const raw: RawDetectionBox[] = preds
      .filter((p) => p.class === 'bird')
      .map((p) => {
        const [bx, by, bw, bh] = p.bbox;
        return {
          label: 'bird',
          confidence: p.score,
          x: Math.max(0, bx / params.canvas.width),
          y: Math.max(0, by / params.canvas.height),
          width: Math.min(1, bw / params.canvas.width),
          height: Math.min(1, bh / params.canvas.height),
          uncertain: p.score < 0.45,
        };
      });
    return {
      boxes: params.tracker.update(raw, undefined, false),
      modelVersion: 'browser-tfjs-coco-ssd-v2',
      latencyMs: Math.round(performance.now() - start),
    };
  }

  const rawEggs = detectEggBlobsOnCanvas(params.canvas, params.zone);
  return {
    boxes: params.tracker.update(rawEggs, params.zone, false),
    modelVersion: 'browser-canvas-egg-contour-v1',
    latencyMs: Math.round(performance.now() - start),
  };
}

export async function runBrowserVisionInference(params: {
  mode: VisionMode;
  file?: File | null;
  liveCanvas?: HTMLCanvasElement | null;
  collectionZone?: EggCollectionZone;
}): Promise<BrowserVisionAnalysis> {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      available: false,
      modelVersion: 'awaiting-service',
      detectedCount: null,
      uncertainDetections: 0,
      averageConfidence: null,
      uniqueTrackedIdsCount: 0,
      duplicatePreventedCount: 0,
      processingMs: 0,
      sampleFrames: [],
      statusMessage: 'Browser canvas unavailable in this runtime.',
    };
  }

  let frames: Array<{ canvas: HTMLCanvasElement; timestampSec: number }> = [];
  try {
    if (params.liveCanvas) {
      frames = [{ canvas: params.liveCanvas, timestampSec: 0 }];
    } else if (params.file) {
      const rendered = await renderSourceToCanvas(params.file);
      frames = rendered.canvases;
    }
  } catch {
    frames = [];
  }

  if (frames.length === 0) {
    return {
      available: false,
      modelVersion: 'awaiting-service',
      detectedCount: null,
      uncertainDetections: 0,
      averageConfidence: null,
      uniqueTrackedIdsCount: 0,
      duplicatePreventedCount: 0,
      processingMs: 0,
      sampleFrames: [],
      statusMessage: 'No decodable photo, video, or live camera frame provided yet.',
    };
  }

  const tracker = new SessionObjectTracker(params.mode);

  if (params.mode === 'flock_vision') {
    const model = await loadCocoModel();
    if (!model) {
      return {
        available: false,
        modelVersion: 'awaiting-service',
        detectedCount: null,
        uncertainDetections: 0,
        averageConfidence: null,
        uniqueTrackedIdsCount: 0,
        duplicatePreventedCount: 0,
        processingMs: 0,
        sampleFrames: [],
        statusMessage: 'TensorFlow.js COCO-SSD model could not initialize on this device (start Python FastAPI service or check network for initial model weights).',
      };
    }

    const sampleFrames: VisionFramePreview[] = [];
    let confSum = 0;
    let confTotal = 0;
    let uncertainCount = 0;

    for (let i = 0; i < frames.length; i += 1) {
      const { canvas, timestampSec } = frames[i]!;
      const predictions = await model.detect(canvas, 40, 0.15);
      const birdPreds = predictions.filter((p) => p.class === 'bird');
      const raw: RawDetectionBox[] = birdPreds.map((pred) => {
        const [bx, by, bw, bh] = pred.bbox;
        const uncertain = pred.score < 0.45;
        if (uncertain) uncertainCount += 1;
        confSum += pred.score;
        confTotal += 1;
        return {
          label: 'bird',
          confidence: pred.score,
          x: Math.max(0, bx / canvas.width),
          y: Math.max(0, by / canvas.height),
          width: Math.min(1, bw / canvas.width),
          height: Math.min(1, bh / canvas.height),
          uncertain,
        };
      });
      const trackedBoxes = tracker.update(raw, undefined, frames.length === 1);
      sampleFrames.push({
        frameIndex: i,
        timestampSec,
        boxes: trackedBoxes,
      });
    }

    const elapsedMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt);
    const uniqueBirds = tracker.uniqueCounted;

    return {
      available: true,
      modelVersion: 'browser-tfjs-coco-ssd-v2',
      detectedCount: uniqueBirds,
      uncertainDetections: uncertainCount,
      averageConfidence: confTotal > 0 ? Math.round((confSum / confTotal) * 1000) / 1000 : null,
      uniqueTrackedIdsCount: tracker.totalTracksCreated,
      duplicatePreventedCount: tracker.duplicatesPrevented,
      processingMs: elapsedMs,
      sampleFrames,
      statusMessage:
        uniqueBirds > 0
          ? `TensorFlow.js COCO-SSD + IoU tracker detected ${uniqueBirds} unique bird(s) across ${sampleFrames.length} frame(s) (${tracker.duplicatesPrevented} duplicate re-detections prevented). Review before saving.`
          : `TensorFlow.js COCO-SSD scanned ${sampleFrames.length} frame(s) and found 0 birds above 15% confidence. Enter human review count or capture a clearer angle.`,
    };
  }

  // Egg Vision contour/shell blob scan inside ROI + cross-frame IoU & line deduplication
  const zone = params.collectionZone ?? { x: 0.12, y: 0.16, width: 0.76, height: 0.68, countingLineY: 0.54 };
  const isSingleFrame = frames.length === 1;
  const sampleFrames: VisionFramePreview[] = frames.map(({ canvas, timestampSec }, i) => {
    const rawEggs = detectEggBlobsOnCanvas(canvas, zone);
    const tracked = tracker.update(rawEggs, zone, isSingleFrame);
    return {
      frameIndex: i,
      timestampSec,
      boxes: tracked,
    };
  });

  const allBoxes = sampleFrames.flatMap((f) => f.boxes);
  const avgConf = allBoxes.length > 0
    ? Math.round((allBoxes.reduce((s, b) => s + b.confidence, 0) / allBoxes.length) * 1000) / 1000
    : null;
  const uncertainCount = allBoxes.filter((b) => b.uncertain).length;
  const elapsedMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt);
  const countedEggs = tracker.uniqueCounted;

  return {
    available: true,
    modelVersion: 'browser-canvas-egg-contour-v1',
    detectedCount: countedEggs,
    uncertainDetections: uncertainCount,
    averageConfidence: avgConf,
    uniqueTrackedIdsCount: tracker.totalTracksCreated,
    duplicatePreventedCount: tracker.duplicatesPrevented,
    processingMs: elapsedMs,
    sampleFrames,
    statusMessage: `Zone ROI + IoU tracker counted ${countedEggs} unique egg(s) inside collection zone across ${sampleFrames.length} frame(s) (${tracker.duplicatesPrevented} duplicate detections prevented). Human reconciliation required before posting to Egg Ledger.`,
  };
}
