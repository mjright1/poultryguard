from __future__ import annotations

from dataclasses import dataclass, field
from typing import Iterable


@dataclass(frozen=True)
class RawDetection:
    label: str
    confidence: float
    x: float
    y: float
    width: float
    height: float
    uncertain: bool = False


@dataclass
class TrackedObject:
    track_id: str
    label: str
    x: float
    y: float
    width: float
    height: float
    last_confidence: float
    frames_seen: int = 1
    frames_missed: int = 0
    uncertain: bool = False
    counted_in_session: bool = False
    crossed_counting_line: bool = False
    last_center_y: float = 0.0

    @property
    def center_x(self) -> float:
        return self.x + self.width / 2.0

    @property
    def center_y(self) -> float:
        return self.y + self.height / 2.0


def compute_iou(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> float:
    ax1, ay1, aw, ah = a
    bx1, by1, bw, bh = b
    ax2, ay2 = ax1 + aw, ay1 + ah
    bx2, by2 = bx1 + bw, by1 + bh

    inter_x1 = max(ax1, bx1)
    inter_y1 = max(ay1, by1)
    inter_x2 = min(ax2, bx2)
    inter_y2 = min(ay2, by2)
    if inter_x2 <= inter_x1 or inter_y2 <= inter_y1:
        return 0.0

    inter_area = (inter_x2 - inter_x1) * (inter_y2 - inter_y1)
    union_area = aw * ah + bw * bh - inter_area
    return inter_area / union_area if union_area > 0 else 0.0


@dataclass
class SessionObjectTracker:
    """
    Session-scoped IoU multi-frame tracker.
    Assigns temporary IDs (T1, T2, ...) strictly within one counting session
    to prevent duplicate counting of the same bird or egg across frames.
    """

    session_id: str
    iou_threshold: float = 0.30
    max_missed_frames: int = 8
    min_frames_for_flock_count: int = 2
    _next_seq: int = 1
    _tracks: dict[str, TrackedObject] = field(default_factory=dict)
    _counted_track_ids: set[str] = field(default_factory=set)
    _crossed_track_ids: set[str] = field(default_factory=set)

    def update(
        self,
        detections: Iterable[RawDetection],
        counting_line_y: float | None = None,
        zone_bounds: tuple[float, float, float, float] | None = None,
    ) -> list[TrackedObject]:
        det_list = list(detections)
        unmatched_tracks = set(self._tracks.keys())
        active_results: list[TrackedObject] = []

        for det in det_list:
            best_id: str | None = None
            best_iou = self.iou_threshold
            det_box = (det.x, det.y, det.width, det.height)

            for tid in unmatched_tracks:
                tr = self._tracks[tid]
                score = compute_iou((tr.x, tr.y, tr.width, tr.height), det_box)
                if score >= best_iou:
                    best_iou = score
                    best_id = tid

            if best_id is not None:
                unmatched_tracks.remove(best_id)
                tr = self._tracks[best_id]
                prev_cy = tr.center_y
                tr.x, tr.y, tr.width, tr.height = det_box
                tr.last_confidence = det.confidence
                tr.uncertain = det.uncertain
                tr.frames_seen += 1
                tr.frames_missed = 0
                tr.last_center_y = prev_cy
            else:
                tid = f"T{self._next_seq}"
                self._next_seq += 1
                tr = TrackedObject(
                    track_id=tid,
                    label=det.label,
                    x=det.x,
                    y=det.y,
                    width=det.width,
                    height=det.height,
                    last_confidence=det.confidence,
                    uncertain=det.uncertain,
                    last_center_y=det.y + det.height / 2.0,
                )
                self._tracks[tid] = tr

            # Flock duplicate-count reduction: count each verified track ID once per session
            if not tr.uncertain and tr.frames_seen >= self.min_frames_for_flock_count:
                if tr.track_id not in self._counted_track_ids:
                    self._counted_track_ids.add(tr.track_id)
                    tr.counted_in_session = True

            # Egg Vision collection-zone + line-crossing deduplicated counting
            if counting_line_y is not None and not tr.uncertain:
                in_zone = True
                if zone_bounds is not None:
                    zx, zy, zw, zh = zone_bounds
                    in_zone = (zx <= tr.center_x <= zx + zw) and (zy <= tr.center_y <= zy + zh)
                crossed = (
                    (tr.last_center_y < counting_line_y <= tr.center_y)
                    or (tr.last_center_y > counting_line_y >= tr.center_y)
                )
                if in_zone and crossed and tr.track_id not in self._crossed_track_ids:
                    self._crossed_track_ids.add(tr.track_id)
                    tr.crossed_counting_line = True

            active_results.append(tr)

        for tid in list(unmatched_tracks):
            tr = self._tracks[tid]
            tr.frames_missed += 1
            if tr.frames_missed > self.max_missed_frames:
                del self._tracks[tid]

        return active_results

    @property
    def unique_flock_count(self) -> int:
        return len(self._counted_track_ids)

    @property
    def unique_egg_line_count(self) -> int:
        return len(self._crossed_track_ids)
