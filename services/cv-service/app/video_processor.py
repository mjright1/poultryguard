from __future__ import annotations

from pathlib import Path
from typing import Callable

from .config import settings
from .detector import DetectorBackend
from .schemas import (
    BoundingBox,
    CollectionZone,
    FrameDetectionPreview,
    VideoMetadata,
    VisionSessionRecord,
)
from .tracker import SessionObjectTracker

try:
    import cv2  # type: ignore[import-not-found]
    OPENCV_INSTALLED = True
except ImportError:
    cv2 = None
    OPENCV_INSTALLED = False


def inspect_video_metadata(video_path: Path, filename: str) -> VideoMetadata:
    size_bytes = video_path.stat().st_size if video_path.exists() else 0
    if not OPENCV_INSTALLED or cv2 is None or not video_path.exists():
        return VideoMetadata(filename=filename, size_bytes=size_bytes)

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        cap.release()
        return VideoMetadata(filename=filename, size_bytes=size_bytes)

    try:
        frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
        duration = round(frame_count / fps, 2) if fps > 0 and frame_count > 0 else None
        return VideoMetadata(
            filename=filename,
            size_bytes=size_bytes,
            frame_count=frame_count or None,
            fps=round(fps, 2) if fps > 0 else None,
            width=width or None,
            height=height or None,
            duration_sec=duration,
        )
    finally:
        cap.release()


def analyze_video_session(
    session: VisionSessionRecord,
    video_path: Path,
    detector: DetectorBackend,
    progress_cb: Callable[[dict], None] | None = None,
) -> VisionSessionRecord:
    """
    Runs genuine frame-by-frame inference and session tracking if a trained detector is installed.
    If no trained model is available, sets status to 'awaiting_model' without fabricating results.
    """
    model_status = detector.status()
    session.model_available = model_status.model_available
    session.model_version = model_status.model_version

    if not model_status.model_available:
        session.processing_status = "awaiting_model"
        session.status_message = model_status.status_message
        session.original_detected_count = None
        if progress_cb:
            progress_cb({"session_id": session.id, "status": "awaiting_model", "message": model_status.status_message})
        return session

    if not OPENCV_INSTALLED or cv2 is None:
        session.processing_status = "failed"
        session.status_message = "OpenCV (cv2) is not installed in the Python environment."
        return session

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        cap.release()
        session.processing_status = "failed"
        session.status_message = "Unable to open uploaded video stream with OpenCV."
        return session

    tracker = SessionObjectTracker(session_id=session.id)
    zone_bounds: tuple[float, float, float, float] | None = None
    line_y: float | None = None
    if session.mode == "egg_vision":
        zone = session.collection_zone or CollectionZone()
        zone_bounds = (zone.x, zone.y, zone.width, zone.height)
        line_y = zone.counting_line_y

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0) or 25.0
    sample_previews: list[FrameDetectionPreview] = []
    confidences: list[float] = []
    uncertain_ids: set[str] = set()
    frame_index = 0

    try:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            if frame_index % max(1, settings.sample_every_n_frames) == 0:
                raw_dets = detector.detect_frame(frame)
                tracked = tracker.update(raw_dets, counting_line_y=line_y, zone_bounds=zone_bounds)
                for obj in tracked:
                    confidences.append(obj.last_confidence)
                    if obj.uncertain:
                        uncertain_ids.add(obj.track_id)

                if len(sample_previews) < 20 and tracked:
                    sample_previews.append(
                        FrameDetectionPreview(
                            frame_index=frame_index,
                            timestamp_sec=round(frame_index / fps, 2),
                            boxes=[
                                BoundingBox(
                                    track_id=obj.track_id,
                                    label=obj.label,
                                    confidence=obj.last_confidence,
                                    x=obj.x,
                                    y=obj.y,
                                    width=obj.width,
                                    height=obj.height,
                                    uncertain=obj.uncertain,
                                    crossed_line=obj.crossed_counting_line,
                                )
                                for obj in tracked
                            ],
                        )
                    )

                if progress_cb and frame_index % (settings.sample_every_n_frames * 5) == 0:
                    progress_cb({
                        "session_id": session.id,
                        "status": "processing",
                        "frame_index": frame_index,
                        "total_frames": total_frames,
                        "current_count": tracker.unique_egg_line_count if session.mode == "egg_vision" else tracker.unique_flock_count,
                    })
            frame_index += 1
    finally:
        cap.release()

    detected_count = (
        tracker.unique_egg_line_count
        if session.mode == "egg_vision"
        else tracker.unique_flock_count
    )
    session.original_detected_count = detected_count
    session.uncertain_detections = len(uncertain_ids)
    session.average_confidence = round((sum(confidences) / len(confidences)) * 100, 1) if confidences else None
    session.sample_frames = sample_previews
    session.processing_status = "awaiting_review"
    session.status_message = (
        f"Processed {frame_index} frame(s). Detected {detected_count} "
        f"{'eggs crossing collection line' if session.mode == 'egg_vision' else 'unique session bird tracks'}. Awaiting human review."
    )
    if progress_cb:
        progress_cb({
            "session_id": session.id,
            "status": "awaiting_review",
            "original_detected_count": detected_count,
            "uncertain_detections": session.uncertain_detections,
        })
    return session
