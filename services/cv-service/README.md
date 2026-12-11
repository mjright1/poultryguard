# FLOCKORA Computer Vision Service

Python FastAPI + OpenCV + YOLO-compatible inference & session-tracking service for **Flock Vision** and **Egg Vision**.

## Features
- **Flock Vision (`/cv/v1/flock/analyze`)**: Video upload, OpenCV frame inspection, pluggable YOLO-compatible chicken detection, IoU session-scoped object tracking (`T1`, `T2`, ... — temporary per session only), duplicate-count reduction, and human review preservation.
- **Egg Vision (`/cv/v1/egg/analyze`)**: Video upload, configurable collection-zone bounds, counting-line crossing logic, duplicate-count prevention, uncertain detection flagging, and human verification.
- **WebSocket Updates (`/cv/v1/sessions/{session_id}/stream`)**: Live frame processing progress updates.
- **Zero Fabrication Guarantee**: If trained `.pt`/`.onnx` model weights (`FLOCK_MODEL_PATH`, `EGG_MODEL_PATH`) or `ultralytics` are not installed, sessions return `processing_status: "awaiting_model"` with `original_detected_count: null`.

## Setup & Run (Python 3.11+)

```powershell
cd C:\Users\victo\Desktop\FLOCKORA\services\cv-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Optional: enable trained YOLO weights
# $env:FLOCK_MODEL_PATH="C:\models\flock-yolo.pt"
# $env:FLOCK_MODEL_VERSION="flock-yolo-v1"
# $env:EGG_MODEL_PATH="C:\models\egg-yolo.pt"
# $env:EGG_MODEL_VERSION="egg-yolo-v1"

uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

## Run Service Tests
```powershell
pytest -v
```
