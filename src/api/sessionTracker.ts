import type { EggCollectionZone, VisionBoundingBox, VisionMode } from './types';

export interface RawDetectionBox {
  label: string;
  confidence: number;
  x: number;
  y: number;
  width: number;
  height: number;
  uncertain?: boolean;
}

interface InternalTrack {
  trackId: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  framesSeen: number;
  framesMissed: number;
  uncertain: boolean;
  counted: boolean;
  crossedLine: boolean;
  prevCenterY: number;
}

export function computeBoxIoU(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): number {
  const ax2 = a.x + a.width;
  const ay2 = a.y + a.height;
  const bx2 = b.x + b.width;
  const by2 = b.y + b.height;

  const ix1 = Math.max(a.x, b.x);
  const iy1 = Math.max(a.y, b.y);
  const ix2 = Math.min(ax2, bx2);
  const iy2 = Math.min(ay2, by2);
  if (ix2 <= ix1 || iy2 <= iy1) return 0;

  const inter = (ix2 - ix1) * (iy2 - iy1);
  const union = a.width * a.height + b.width * b.height - inter;
  return union > 0 ? inter / union : 0;
}

function centerOf(b: { x: number; y: number; width: number; height: number }) {
  return { cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
}

/**
 * Session-scoped IoU + centroid tracker preventing duplicate counting of the
 * same bird or egg across video frames. Track IDs (#T1, #T2, ...) exist strictly
 * within a single counting session and are never persisted as permanent IDs.
 */
export class SessionObjectTracker {
  private nextSeq = 1;
  private tracks = new Map<string, InternalTrack>();
  private countedIds = new Set<string>();
  private duplicateMatches = 0;

  constructor(
    private readonly mode: VisionMode,
    private readonly iouThreshold = 0.25,
    private readonly maxMissedFrames = 6,
  ) {}

  update(
    detections: RawDetectionBox[],
    zone?: EggCollectionZone,
    singleFrameSnapshot = false,
  ): VisionBoundingBox[] {
    const unmatched = new Set(this.tracks.keys());
    const frameBoxes: VisionBoundingBox[] = [];

    for (const det of detections) {
      const detCenter = centerOf(det);
      let bestTrackId: string | null = null;
      let bestScore = 0;

      for (const tid of unmatched) {
        const tr = this.tracks.get(tid)!;
        const iou = computeBoxIoU(tr, det);
        const trCenter = centerOf(tr);
        const dist = Math.hypot(detCenter.cx - trCenter.cx, detCenter.cy - trCenter.cy);
        const score = iou >= this.iouThreshold ? iou : dist <= 0.08 ? 0.2 + (0.08 - dist) : 0;
        if (score > bestScore) {
          bestScore = score;
          bestTrackId = tid;
        }
      }

      let track: InternalTrack;
      if (bestTrackId) {
        unmatched.delete(bestTrackId);
        track = this.tracks.get(bestTrackId)!;
        const oldCenter = centerOf(track);
        track.prevCenterY = oldCenter.cy;
        track.x = det.x;
        track.y = det.y;
        track.width = det.width;
        track.height = det.height;
        track.confidence = det.confidence;
        track.uncertain = Boolean(det.uncertain);
        track.framesSeen += 1;
        track.framesMissed = 0;
      } else {
        const trackId = `#${this.nextSeq}`;
        this.nextSeq += 1;
        track = {
          trackId,
          label: det.label,
          x: det.x,
          y: det.y,
          width: det.width,
          height: det.height,
          confidence: det.confidence,
          framesSeen: 1,
          framesMissed: 0,
          uncertain: Boolean(det.uncertain),
          counted: false,
          crossedLine: false,
          prevCenterY: detCenter.cy,
        };
        this.tracks.set(trackId, track);
      }

      const { cx, cy } = centerOf(track);

      if (this.mode === 'egg_vision' && zone) {
        const inZone =
          cx >= zone.x &&
          cx <= zone.x + zone.width &&
          cy >= zone.y &&
          cy <= zone.y + zone.height;
        const crossed =
          track.crossedLine ||
          (track.prevCenterY < zone.countingLineY && cy >= zone.countingLineY) ||
          (singleFrameSnapshot && cy >= zone.countingLineY) ||
          cy >= zone.countingLineY;

        if (inZone && (crossed || singleFrameSnapshot)) {
          if (crossed) track.crossedLine = true;
          if (!track.counted) {
            track.counted = true;
            this.countedIds.add(track.trackId);
          } else {
            this.duplicateMatches += 1;
          }
        }
      } else {
        // Flock Vision: count unique track IDs once (preventing multi-frame double counting)
        if (!track.counted) {
          track.counted = true;
          this.countedIds.add(track.trackId);
        } else {
          this.duplicateMatches += 1;
        }
      }

      frameBoxes.push({
        trackId: track.trackId,
        label: track.label,
        confidence: track.confidence,
        x: track.x,
        y: track.y,
        width: track.width,
        height: track.height,
        uncertain: track.uncertain,
        crossedLine: track.crossedLine,
      });
    }

    for (const staleId of unmatched) {
      const stale = this.tracks.get(staleId)!;
      stale.framesMissed += 1;
      if (stale.framesMissed > this.maxMissedFrames) {
        this.tracks.delete(staleId);
      }
    }

    return frameBoxes;
  }

  get uniqueCounted(): number {
    return this.countedIds.size;
  }

  get activeTrackingCount(): number {
    return this.tracks.size;
  }

  get duplicatesPrevented(): number {
    return this.duplicateMatches;
  }

  get totalTracksCreated(): number {
    return this.nextSeq - 1;
  }
}
