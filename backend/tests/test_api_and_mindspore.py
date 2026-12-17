from __future__ import annotations

import io
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from backend.main import app
from backend.train_mindspore import train_all_models


def _make_test_jpeg_bytes(rgb: tuple[int, int, int] = (165, 42, 40)) -> bytes:
    img = Image.new("RGB", (64, 64), color=rgb)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def test_mindspore_training_and_inference_endpoints(tmp_path: Path):
    # Ensure genuine MindSpore .ckpt checkpoints exist cleanly
    train_summary = train_all_models(
        dataset_dir=tmp_path / "dataset",
        models_dir=Path("backend/models"),
        epochs=4,
        bootstrap_if_missing=True,
    )
    assert Path("backend/models/poultry_disease_mindspore.ckpt").is_file()
    assert Path("backend/models/flock_vision_mindspore.ckpt").is_file()
    assert train_summary["disease"]["sample_count"] > 0

    with TestClient(app) as client:
        health_res = client.get("/api/v1/health")
        assert health_res.status_code == 200
        health = health_res.json()
        assert health["mindspore"]["disease_model_loaded"] is True
        assert health["mindspore"]["vision_model_loaded"] is True

        # 1. Disease Classification + OBS/Local fallback upload + Herbal guidance + DB persistence
        img_bytes = _make_test_jpeg_bytes((168, 44, 42))
        dis_res = client.post(
            "/api/v1/disease/analyze",
            data={
                "farm_id": "farm-kawempe-1",
                "farm_name": "Kawempe Farm",
                "district": "Fort Portal / Kabarole",
                "notes": "Bloody litter check",
                "preferred_language": "en",
            },
            files={"file": ("sample_droppings.jpg", img_bytes, "image/jpeg")},
        )
        assert dis_res.status_code == 200
        dis_body = dis_res.json()
        assert dis_body["prediction"]["model_available"] is True
        assert dis_body["prediction"]["predicted_label"] in (
            "Healthy",
            "Coccidiosis Risk",
            "Newcastle Risk",
            "Respiratory Stress Risk",
        )
        assert dis_body["storage"]["mode"] in ("huawei_obs", "local_fallback")
        assert len(dis_body["herbal_support"]) >= 1

        # 2. Vision Frame Inference (Flock & Egg)
        vis_res = client.post(
            "/api/v1/vision/analyze",
            data={"mode": "flock_vision", "farm_id": "farm-kawempe-1", "house_name": "House 1"},
            files={"file": ("flock_frame.jpg", _make_test_jpeg_bytes((195, 135, 110)), "image/jpeg")},
        )
        assert vis_res.status_code == 200
        assert vis_res.json()["model_available"] is True

        # 3. Persisted Flock Log, Alerts & SACCO Credit Ledger endpoints
        fl_res = client.post(
            "/api/v1/flocks",
            json={"breed": "Kuroiler Test", "bird_count": 150, "house_name": "House 1", "farm_name": "Kawempe Farm"},
        )
        assert fl_res.status_code == 200
        assert any(f["breed"] == "Kuroiler Test" for f in client.get("/api/v1/flocks").json())

        al_res = client.get("/api/v1/alerts")
        assert al_res.status_code == 200
        alerts = al_res.json()
        assert len(alerts) >= 1
        patch_res = client.patch(f"/api/v1/alerts/{alerts[0]['id']}", json={"status": "Acknowledged"})
        assert patch_res.status_code == 200

        cr_res = client.post(
            "/api/v1/credit/ledger",
            json={
                "certificate_id": "BCS-TEST-01",
                "farmer_name": "Samuel Wasswa",
                "farm_name": "Kawempe Farm",
                "institution_name": "Kabarole Poultry SACCO (Fort Portal Pilot)",
                "requested_amount_ugx": 400000,
                "trust_score": 82,
            },
        )
        assert cr_res.status_code == 200
        app_id = cr_res.json()["id"]
        assert client.patch(
            f"/api/v1/credit/ledger/{app_id}",
            json={"status": "Approved", "interest_rate_percent": 11.5},
        ).status_code == 200
