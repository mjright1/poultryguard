from __future__ import annotations

import io
import json
from pathlib import Path
from typing import Any

import mindspore as ms  # type: ignore[import-untyped]
import mindspore.ops as ops  # type: ignore[import-untyped]
import numpy as np
from PIL import Image

from .config import settings
from .models import DISEASE_CLASSES, VISION_CLASSES, FlockVisionCounter, FlockoraDiseaseNet


def _preprocess_image_bytes(image_bytes: bytes) -> tuple[ms.Tensor, np.ndarray]:
    with Image.open(io.BytesIO(image_bytes)) as im:
        rgb = im.convert("RGB").resize((64, 64))
        hwc = np.asarray(rgb, dtype=np.float32) / 255.0
    chw = np.transpose(hwc, (2, 0, 1))[None, ...]  # [1, 3, 64, 64]
    return ms.Tensor(chw, dtype=ms.float32), hwc


def _read_meta(ckpt_path: Path) -> dict[str, Any]:
    meta_path = ckpt_path.with_suffix(".meta.json")
    if meta_path.is_file():
        try:
            return json.loads(meta_path.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


class MindSporeInferenceEngine:
    """
    Loads real Huawei MindSpore 2.x .ckpt checkpoints and executes forward-pass
    inference for `FlockoraDiseaseNet` and `FlockVisionCounter`.
    Never substitutes hardcoded predictions when checkpoints are unavailable.
    """

    def __init__(self) -> None:
        ms.set_context(mode=ms.PYNATIVE_MODE, device_target=settings.mindspore_device_target)
        self.softmax = ops.Softmax(axis=1)

        self.disease_ckpt = Path(settings.mindspore_disease_ckpt)
        self.vision_ckpt = Path(settings.mindspore_vision_ckpt)

        self.disease_net: FlockoraDiseaseNet | None = None
        self.disease_meta: dict[str, Any] = {}
        self.vision_net: FlockVisionCounter | None = None
        self.vision_meta: dict[str, Any] = {}

        self.reload_models()

    def reload_models(self) -> None:
        if self.disease_ckpt.is_file():
            try:
                net = FlockoraDiseaseNet(num_classes=len(DISEASE_CLASSES))
                params = ms.load_checkpoint(str(self.disease_ckpt))
                ms.load_param_into_net(net, params)
                net.set_train(False)
                self.disease_net = net
                self.disease_meta = _read_meta(self.disease_ckpt)
            except Exception:
                self.disease_net = None
                self.disease_meta = {}
        else:
            self.disease_net = None
            self.disease_meta = {}

        if self.vision_ckpt.is_file():
            try:
                vnet = FlockVisionCounter(num_classes=len(VISION_CLASSES))
                vparams = ms.load_checkpoint(str(self.vision_ckpt))
                ms.load_param_into_net(vnet, vparams)
                vnet.set_train(False)
                self.vision_net = vnet
                self.vision_meta = _read_meta(self.vision_ckpt)
            except Exception:
                self.vision_net = None
                self.vision_meta = {}
        else:
            self.vision_net = None
            self.vision_meta = {}

    def status(self) -> dict[str, Any]:
        return {
            "mindspore_version": ms.__version__,
            "device_target": settings.mindspore_device_target,
            "disease_model_loaded": self.disease_net is not None,
            "disease_ckpt_path": str(self.disease_ckpt),
            "disease_weights_origin": self.disease_meta.get("weights_origin", "not-loaded"),
            "vision_model_loaded": self.vision_net is not None,
            "vision_ckpt_path": str(self.vision_ckpt),
            "vision_weights_origin": self.vision_meta.get("weights_origin", "not-loaded"),
        }

    def predict_disease(self, image_bytes: bytes) -> dict[str, Any]:
        if self.disease_net is None:
            return {
                "model_available": False,
                "status": "model_unavailable",
                "framework": f"Huawei MindSpore {ms.__version__}",
                "model_version": "unloaded",
                "predicted_label": "Model Unavailable (Checkpoint Missing)",
                "confidence": 0.0,
                "probabilities": {},
                "clinical_disclaimer": (
                    f"No valid MindSpore checkpoint loaded from {self.disease_ckpt}. "
                    "Run `python -m backend.train_mindspore` or install verified veterinary weights."
                ),
            }

        tensor, _ = _preprocess_image_bytes(image_bytes)
        logits = self.disease_net(tensor)
        probs_np = self.softmax(logits).asnumpy()[0]

        probabilities = {
            DISEASE_CLASSES[idx]: round(float(probs_np[idx]), 4)
            for idx in range(len(DISEASE_CLASSES))
        }
        top_idx = int(np.argmax(probs_np))
        predicted_label = DISEASE_CLASSES[top_idx]
        confidence = round(float(probs_np[top_idx]), 4)
        weights_origin = self.disease_meta.get("weights_origin", "trained")

        return {
            "model_available": True,
            "status": "ok",
            "framework": f"Huawei MindSpore {ms.__version__}",
            "model_version": f"FlockoraDiseaseNet ({weights_origin})",
            "predicted_label": predicted_label,
            "confidence": confidence,
            "probabilities": probabilities,
            "clinical_disclaimer": (
                "AI screening result only (suspected indicator; NOT a confirmed veterinary diagnosis). "
                + (
                    "Pipeline trained on synthetic demo samples pending veterinary-labelled dataset."
                    if weights_origin == "synthetic_pipeline_demo"
                    else "Confirm with a licensed Veterinary Officer before administering treatment."
                )
            ),
        }

    def analyze_vision_frame(self, image_bytes: bytes, mode: str = "flock_vision") -> dict[str, Any]:
        if self.vision_net is None:
            return {
                "model_available": False,
                "status": "model_unavailable",
                "framework": f"Huawei MindSpore {ms.__version__}",
                "model_version": "unloaded",
                "scene_classification": "Model Unavailable",
                "confidence": 0.0,
                "anomaly_detected": False,
                "detected_count": 0,
                "uncertain_detections": 0,
                "duplicate_suppressed": 0,
                "lethargy_or_huddling_watch": False,
                "boxes": [],
            }

        tensor, hwc = _preprocess_image_bytes(image_bytes)
        logits = self.vision_net(tensor)
        probs_np = self.softmax(logits).asnumpy()[0]

        top_idx = int(np.argmax(probs_np))
        scene_label = VISION_CLASSES[top_idx]
        confidence = round(float(probs_np[top_idx]), 4)
        target_label = "egg" if mode == "egg_vision" else "chicken"

        det = FlockVisionCounter.extract_and_deduplicate_detections(hwc, label=target_label)
        boxes = det["boxes"]
        detected_count = (
            sum(1 for b in boxes if b["crossed_line"]) if mode == "egg_vision" else len(boxes)
        )
        anomaly_detected = bool(
            scene_label == "Crowded / Huddling Anomaly" or det["lethargy_or_huddling_watch"]
        )

        return {
            "model_available": True,
            "status": "ok",
            "framework": f"Huawei MindSpore {ms.__version__}",
            "model_version": f"FlockVisionCounter ({self.vision_meta.get('weights_origin', 'trained')})",
            "scene_classification": scene_label,
            "confidence": confidence,
            "anomaly_detected": anomaly_detected,
            "detected_count": detected_count,
            "uncertain_detections": sum(1 for b in boxes if b["uncertain"]),
            "duplicate_suppressed": det["duplicate_suppressed"],
            "lethargy_or_huddling_watch": det["lethargy_or_huddling_watch"],
            "boxes": boxes,
        }


_engine_instance: MindSporeInferenceEngine | None = None


def get_inference_engine() -> MindSporeInferenceEngine:
    global _engine_instance
    if _engine_instance is None:
        _engine_instance = MindSporeInferenceEngine()
    return _engine_instance
