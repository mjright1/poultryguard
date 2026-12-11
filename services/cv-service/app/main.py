from __future__ import annotations

import asyncio
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, File, Form, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .detector import ULTRALYTICS_INSTALLED, ModelRegistry
from .schemas import (
    CollectionZone,
    HealthResponse,
    ModelStatus,
    ReviewSessionRequest,
    VisionSessionRecord,
)
from .video_processor import OPENCV_INSTALLED, analyze_video_session, inspect_video_metadata

app = FastAPI(
    title="FLOCKORA Computer Vision Service",
    version="0.3.0",
    description="Flock Vision and Egg Vision detection, session tracking, and human-review API.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.allowed_origins),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

registry = ModelRegistry()
sessions_store: dict[str, VisionSessionRecord] = {}
ws_subscribers: dict[str, list[WebSocket]] = {}


def _safe_filename(original: str | None) -> str:
    base = Path(original or "upload.mp4").name
    cleaned = "".join(ch for ch in base if ch.isalnum() or ch in ("-", "_", "."))
    return cleaned or "upload.mp4"


async def _broadcast(session_id: str, payload: dict) -> None:
    for ws in list(ws_subscribers.get(session_id, [])):
        try:
            await ws.send_json(payload)
        except Exception:
            ws_subscribers[session_id].remove(ws)


@app.get("/cv/v1/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        opencv_available=OPENCV_INSTALLED,
        ultralytics_available=ULTRALYTICS_INSTALLED,
        models=registry.statuses(),
    )


@app.get("/cv/v1/models", response_model=list[ModelStatus])
def list_models() -> list[ModelStatus]:
    return registry.statuses()


@app.get("/cv/v1/sessions", response_model=list[VisionSessionRecord])
def list_sessions() -> list[VisionSessionRecord]:
    return sorted(sessions_store.values(), key=lambda s: s.created_at, reverse=True)


@app.get("/cv/v1/sessions/{session_id}", response_model=VisionSessionRecord)
def get_session(session_id: str) -> VisionSessionRecord:
    record = sessions_store.get(session_id)
    if not record:
        raise HTTPException(status_code=404, detail="Vision session not found.")
    return record


async def _create_and_run_session(
    mode: Literal["flock_vision", "egg_vision"],
    farm_id: str,
    farm_name: str,
    house_id: str,
    house_name: str,
    video_source: str,
    source_type: Literal["recorded_upload", "live_camera_prep"],
    file: UploadFile | None,
    collection_zone: CollectionZone | None = None,
) -> VisionSessionRecord:
    session_id = f"cv-{uuid.uuid4().hex[:10]}"
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    saved_path = settings.upload_dir / f"{session_id}_{_safe_filename(file.filename if file else video_source)}"

    if file is not None:
        content = await file.read()
        max_bytes = settings.max_upload_mb * 1024 * 1024
        if len(content) > max_bytes:
            raise HTTPException(status_code=413, detail=f"Video exceeds max upload limit ({settings.max_upload_mb} MB).")
        saved_path.write_bytes(content)
        metadata = inspect_video_metadata(saved_path, _safe_filename(file.filename))
    else:
        metadata = None

    detector = registry.get(mode)
    model_status = detector.status()
    session = VisionSessionRecord(
        id=session_id,
        mode=mode,
        farm_id=farm_id,
        farm_name=farm_name,
        house_id=house_id,
        house_name=house_name,
        video_source=video_source,
        source_type=source_type,
        model_version=model_status.model_version,
        model_available=model_status.model_available,
        processing_status="queued",
        status_message="Session created.",
        collection_zone=collection_zone,
        video_metadata=metadata,
    )

    if source_type == "live_camera_prep":
        session.processing_status = "awaiting_model" if not model_status.model_available else "queued"
        session.status_message = (
            "Live camera stream prepared. Connect an RTSP/edge camera gateway to begin streaming inference."
            if model_status.model_available
            else f"Live camera prep registered; {model_status.status_message}"
        )
    elif file is not None:
        loop = asyncio.get_running_loop()

        def emit(payload: dict) -> None:
            loop.call_soon_threadsafe(asyncio.create_task, _broadcast(session_id, payload))

        session = analyze_video_session(session, saved_path, detector, progress_cb=emit)

    sessions_store[session_id] = session
    return session


@app.post("/cv/v1/flock/analyze", response_model=VisionSessionRecord)
async def analyze_flock(
    farm_id: str = Form(...),
    farm_name: str = Form("Kawempe Farm"),
    house_id: str = Form(...),
    house_name: str = Form(...),
    video_source: str = Form("Recorded upload"),
    source_type: Literal["recorded_upload", "live_camera_prep"] = Form("recorded_upload"),
    video: UploadFile | None = File(None),
) -> VisionSessionRecord:
    if source_type == "recorded_upload" and video is None:
        raise HTTPException(status_code=400, detail="A video file is required for recorded video analysis.")
    return await _create_and_run_session(
        mode="flock_vision",
        farm_id=farm_id,
        farm_name=farm_name,
        house_id=house_id,
        house_name=house_name,
        video_source=video_source,
        source_type=source_type,
        file=video,
    )


@app.post("/cv/v1/egg/analyze", response_model=VisionSessionRecord)
async def analyze_egg(
    farm_id: str = Form(...),
    farm_name: str = Form("Kawempe Farm"),
    house_id: str = Form(...),
    house_name: str = Form(...),
    video_source: str = Form("Recorded upload"),
    source_type: Literal["recorded_upload", "live_camera_prep"] = Form("recorded_upload"),
    collection_zone_json: str | None = Form(None),
    video: UploadFile | None = File(None),
) -> VisionSessionRecord:
    if source_type == "recorded_upload" and video is None:
        raise HTTPException(status_code=400, detail="A video file is required for recorded Egg Vision analysis.")
    zone = CollectionZone()
    if collection_zone_json:
        try:
            zone = CollectionZone.model_validate(json.loads(collection_zone_json))
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Invalid collection_zone_json: {exc}") from exc
    return await _create_and_run_session(
        mode="egg_vision",
        farm_id=farm_id,
        farm_name=farm_name,
        house_id=house_id,
        house_name=house_name,
        video_source=video_source,
        source_type=source_type,
        file=video,
        collection_zone=zone,
    )


@app.post("/cv/v1/sessions/{session_id}/review", response_model=VisionSessionRecord)
def review_session(session_id: str, payload: ReviewSessionRequest) -> VisionSessionRecord:
    record = sessions_store.get(session_id)
    if not record:
        raise HTTPException(status_code=404, detail="Vision session not found.")
    record.reviewed_count = payload.reviewed_count
    record.reviewer = payload.reviewer
    record.reviewed_at = datetime.now(timezone.utc).isoformat()
    record.processing_status = "reviewed"
    record.status_message = f"Reviewed by {payload.reviewer}: confirmed count {payload.reviewed_count}."
    return record


@app.websocket("/cv/v1/sessions/{session_id}/stream")
async def session_stream(websocket: WebSocket, session_id: str) -> None:
    await websocket.accept()
    ws_subscribers.setdefault(session_id, []).append(websocket)
    try:
        if session_id in sessions_store:
            await websocket.send_json({
                "session_id": session_id,
                "status": sessions_store[session_id].processing_status,
                "original_detected_count": sessions_store[session_id].original_detected_count,
                "message": sessions_store[session_id].status_message,
            })
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        if websocket in ws_subscribers.get(session_id, []):
            ws_subscribers[session_id].remove(websocket)
