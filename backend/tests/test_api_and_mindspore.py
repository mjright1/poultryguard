from __future__ import annotations

import io
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

from backend.inference_mindspore import MindSporeInferenceEngine
from backend.main import app
from backend.models import DISEASE_CLASSES
from backend.train_mindspore import train_all_models


def _make_test_jpeg_bytes(rgb: tuple[int, int, int] = (165, 42, 40)) -> bytes:
    img = Image.new("RGB", (64, 64), color=rgb)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def test_mindspore_training_and_all_v1_endpoints(tmp_path: Path):
    ckpt_dir = Path("backend/checkpoints")
    train_summary = train_all_models(
        dataset_dir=tmp_path / "dataset",
        models_dir=ckpt_dir,
        epochs=4,
        bootstrap_if_missing=True,
    )
    assert (ckpt_dir / "poultry_disease_mindspore.ckpt").is_file()
    assert (ckpt_dir / "flock_vision_mindspore.ckpt").is_file()
    assert train_summary["disease"]["train_samples"] > 0
    assert "val_loss" in train_summary["disease"]
    assert "val_accuracy_on_split" in train_summary["disease"]

    with TestClient(app) as client:
        # Health endpoints
        assert client.get("/health").status_code == 200
        health = client.get("/api/v1/health").json()
        assert health["mindspore"]["disease_model_loaded"] is True
        assert health["mindspore"]["vision_model_loaded"] is True

        # 1. Disease prediction endpoint (/api/v1/disease/predict)
        img_bytes = _make_test_jpeg_bytes((168, 44, 42))
        dis_res = client.post(
            "/api/v1/disease/predict",
            data={
                "farm_id": "farm-fortportal-1",
                "farm_name": "Kabarole Rwenzori Poultry Hub",
                "district": "Fort Portal / Kabarole",
                "latitude": "0.671",
                "longitude": "30.275",
                "notes": "Reddish droppings screen",
                "preferred_language": "lg",
            },
            files={"file": ("sample_droppings.jpg", img_bytes, "image/jpeg")},
        )
        assert dis_res.status_code == 200
        dis_body = dis_res.json()
        assert dis_body["prediction"]["model_available"] is True
        assert dis_body["prediction"]["predicted_label"] in DISEASE_CLASSES
        assert dis_body["storage"]["mode"] in ("huawei_obs", "local_fallback")
        assert dis_body["geospatial_risk_zones"]["nearby_count"] >= 1
        assert len(dis_body["herbal_support"]) >= 1

        # Reject empty upload cleanly
        empty_res = client.post(
            "/api/v1/disease/predict",
            files={"file": ("empty.jpg", b"", "image/jpeg")},
        )
        assert empty_res.status_code == 400

        # 2. Flock counting endpoint (/api/v1/flock/count)
        vis_res = client.post(
            "/api/v1/flock/count",
            data={"mode": "flock_vision", "farm_id": "farm-fortportal-1", "house_name": "House 1"},
            files={"file": ("flock_frame.jpg", _make_test_jpeg_bytes((195, 135, 110)), "image/jpeg")},
        )
        assert vis_res.status_code == 200
        vis_body = vis_res.json()
        assert vis_body["model_available"] is True
        assert "duplicate_suppressed" in vis_body

        # 3. Remaining required /api/v1/* endpoints
        assert client.get("/api/v1/outbreaks").status_code == 200
        herbs_lg = client.get("/api/v1/herbs?lang=lg")
        assert herbs_lg.status_code == 200
        assert len(herbs_lg.json()) >= 2

        prod = client.get("/api/v1/farm/production")
        assert prod.status_code == 200
        assert prod.json()["summary"]["total_recorded_birds"] > 0

        credit_prof = client.get("/api/v1/finance/credit-profile?farm_id=farm-kawempe-1")
        assert credit_prof.status_code == 200
        assert "consented_evidence_records" in credit_prof.json()

        waste_res = client.post(
            "/api/v1/waste/listings",
            json={
                "farm_id": "farm-fortportal-1",
                "farm_name": "Kabarole Rwenzori Poultry Hub",
                "title": "Test Compost Lot 50kg",
                "stream_type": "fertilizer_compost",
                "region": "Fort Portal / Kabarole",
                "estimated_kg": 400,
                "measured_kg": 350,
                "price_ugx": 27000,
            },
        )
        assert waste_res.status_code == 200
        assert len(client.get("/api/v1/waste/listings").json()["listings"]) >= 1


def test_missing_checkpoint_reports_model_unavailable():
    engine = MindSporeInferenceEngine()
    engine.disease_net = None
    res = engine.predict_disease(_make_test_jpeg_bytes())
    assert res["model_available"] is False
    assert res["status"] == "model_unavailable"
