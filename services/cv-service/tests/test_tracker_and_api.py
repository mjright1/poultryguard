from __future__ import annotations

from io import BytesIO
from fastapi.testclient import TestClient

from app.main import app, sessions_store
from app.tracker import RawDetection, SessionObjectTracker


def test_flock_tracker_deduplicates_across_frames() -> None:
    tracker = SessionObjectTracker(session_id="sess-1", min_frames_for_flock_count=2)

    # Frame 1: two birds appear
    f1 = tracker.update([
        RawDetection(label="chicken", confidence=0.91, x=0.10, y=0.20, width=0.15, height=0.15),
        RawDetection(label="chicken", confidence=0.88, x=0.60, y=0.40, width=0.14, height=0.14),
    ])
    assert [t.track_id for t in f1] == ["T1", "T2"]
    assert tracker.unique_flock_count == 0

    # Frame 2 & 3: same two birds move slightly -> same temporary IDs, counted once each
    f2 = tracker.update([
        RawDetection(label="chicken", confidence=0.92, x=0.11, y=0.21, width=0.15, height=0.15),
        RawDetection(label="chicken", confidence=0.87, x=0.61, y=0.41, width=0.14, height=0.14),
    ])
    assert [t.track_id for t in f2] == ["T1", "T2"]
    assert tracker.unique_flock_count == 2

    tracker.update([
        RawDetection(label="chicken", confidence=0.90, x=0.12, y=0.22, width=0.15, height=0.15),
        RawDetection(label="chicken", confidence=0.89, x=0.62, y=0.42, width=0.14, height=0.14),
    ])
    assert tracker.unique_flock_count == 2


def test_egg_tracker_counts_line_crossing_inside_zone_once() -> None:
    tracker = SessionObjectTracker(session_id="egg-sess-1")
    zone = (0.1, 0.1, 0.8, 0.8)
    line_y = 0.50

    # Egg A above line inside zone, Egg B outside zone (x=0.01)
    tracker.update([
        RawDetection(label="egg", confidence=0.93, x=0.30, y=0.35, width=0.08, height=0.08),
        RawDetection(label="egg", confidence=0.90, x=0.01, y=0.35, width=0.06, height=0.06),
    ], counting_line_y=line_y, zone_bounds=zone)
    assert tracker.unique_egg_line_count == 0

    # Both cross line_y = 0.50 -> only Egg A inside collection zone counts
    tracker.update([
        RawDetection(label="egg", confidence=0.94, x=0.30, y=0.52, width=0.08, height=0.08),
        RawDetection(label="egg", confidence=0.91, x=0.01, y=0.52, width=0.06, height=0.06),
    ], counting_line_y=line_y, zone_bounds=zone)
    assert tracker.unique_egg_line_count == 1

    # Egg A lingers across line in subsequent frame -> no duplicate count
    tracker.update([
        RawDetection(label="egg", confidence=0.95, x=0.30, y=0.54, width=0.08, height=0.08),
    ], counting_line_y=line_y, zone_bounds=zone)
    assert tracker.unique_egg_line_count == 1


def test_api_never_fabricates_counts_when_model_uninstalled() -> None:
    sessions_store.clear()
    client = TestClient(app)

    health = client.get("/cv/v1/health")
    assert health.status_code == 200
    body = health.json()
    assert body["service"] == "flockora-cv-service"

    resp = client.post(
        "/cv/v1/flock/analyze",
        data={
            "farm_id": "farm-kawempe-1",
            "farm_name": "Kawempe Farm",
            "house_id": "house-1",
            "house_name": "House 1",
            "video_source": "sample.mp4",
            "source_type": "recorded_upload",
        },
        files={"video": ("sample.mp4", BytesIO(b"fake-mp4-bytes"), "video/mp4")},
    )
    assert resp.status_code == 200
    session = resp.json()
    assert session["processing_status"] == "awaiting_model"
    assert session["model_available"] is False
    assert session["original_detected_count"] is None
    assert session["session_tracks_temporary_only"] is True

    # Human review works while preserving original_detected_count=None
    review = client.post(
        f"/cv/v1/sessions/{session['id']}/review",
        json={"reviewed_count": 418, "reviewer": "Joseph Mukasa"},
    )
    assert review.status_code == 200
    reviewed = review.json()
    assert reviewed["original_detected_count"] is None
    assert reviewed["reviewed_count"] == 418
    assert reviewed["processing_status"] == "reviewed"
