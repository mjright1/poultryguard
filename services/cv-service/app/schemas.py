from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal
from pydantic import BaseModel, Field

VisionMode = Literal["flock_vision", "egg_vision"]
ProcessingStatus = Literal[
    "awaiting_model",
    "queued",
    "processing",
    "awaiting_review",
    "reviewed",
    "failed",
]


class BoundingBox(BaseModel):
    track_id: str = Field(description="Temporary session-only tracking ID (never permanent across sessions).")
    label: str
    confidence: float = Field(ge=0.0, le=1.0)
    x: float = Field(ge=0.0, le=1.0, description="Normalized left coordinate [0..1]")
    y: float = Field(ge=0.0, le=1.0, description="Normalized top coordinate [0..1]")
    width: float = Field(ge=0.0, le=1.0)
    height: float = Field(ge=0.0, le=1.0)
    uncertain: bool = False
    crossed_line: bool = False


class FrameDetectionPreview(BaseModel):
    frame_index: int
    timestamp_sec: float
    boxes: list[BoundingBox] = Field(default_factory=list)


class CollectionZone(BaseModel):
    x: float = Field(default=0.1, ge=0.0, le=1.0)
    y: float = Field(default=0.15, ge=0.0, le=1.0)
    width: float = Field(default=0.8, gt=0.0, le=1.0)
    height: float = Field(default=0.7, gt=0.0, le=1.0)
    counting_line_y: float = Field(default=0.55, ge=0.0, le=1.0)


class VideoMetadata(BaseModel):
    filename: str
    size_bytes: int
    frame_count: int | None = None
    fps: float | None = None
    width: int | None = None
    height: int | None = None
    duration_sec: float | None = None


class ModelStatus(BaseModel):
    mode: VisionMode
    model_available: bool
    model_version: str
    backend: str
    weights_path: str | None = None
    status_message: str


class HealthResponse(BaseModel):
    service: str = "flockora-cv-service"
    status: str = "ok"
    opencv_available: bool
    ultralytics_available: bool
    models: list[ModelStatus]


class VisionSessionRecord(BaseModel):
    id: str
    mode: VisionMode
    farm_id: str
    farm_name: str
    house_id: str
    house_name: str
    video_source: str
    source_type: Literal["recorded_upload", "live_camera_prep"]
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    model_version: str
    model_available: bool
    processing_status: ProcessingStatus
    status_message: str
    original_detected_count: int | None = None
    uncertain_detections: int = 0
    reviewed_count: int | None = None
    reviewer: str | None = None
    reviewed_at: str | None = None
    average_confidence: float | None = None
    duplicate_reduction_applied: bool = True
    session_tracks_temporary_only: bool = True
    collection_zone: CollectionZone | None = None
    video_metadata: VideoMetadata | None = None
    sample_frames: list[FrameDetectionPreview] = Field(default_factory=list)


class ReviewSessionRequest(BaseModel):
    reviewed_count: int = Field(ge=0)
    reviewer: str = Field(min_length=1, max_length=120)
    notes: str | None = None
