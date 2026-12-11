from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any

from .config import settings
from .schemas import ModelStatus, VisionMode
from .tracker import RawDetection

try:
    from ultralytics import YOLO  # type: ignore[import-not-found]
    ULTRALYTICS_INSTALLED = True
except ImportError:
    YOLO = None
    ULTRALYTICS_INSTALLED = False


class DetectorBackend(ABC):
    @abstractmethod
    def is_ready(self) -> bool: ...

    @abstractmethod
    def status(self) -> ModelStatus: ...

    @abstractmethod
    def detect_frame(self, frame: Any) -> list[RawDetection]: ...


class YoloCompatibleDetector(DetectorBackend):
    """
    Pluggable YOLO-compatible detector adapter.
    Loads real weights only when ultralytics is installed and the configured weights file exists.
    Never fabricates detections when weights are missing.
    """

    def __init__(
        self,
        mode: VisionMode,
        weights_path: str | None,
        model_version: str,
        target_label: str,
    ) -> None:
        self.mode = mode
        self.weights_path = weights_path
        self.model_version = model_version
        self.target_label = target_label
        self._model: Any = None
        self._load_error: str | None = None

        if weights_path and Path(weights_path).is_file() and ULTRALYTICS_INSTALLED and YOLO is not None:
            try:
                self._model = YOLO(weights_path)
            except Exception as exc:  # pragma: no cover - defensive load guard
                self._load_error = f"Failed to load YOLO weights: {exc}"

    def is_ready(self) -> bool:
        return self._model is not None

    def status(self) -> ModelStatus:
        if self.is_ready():
            return ModelStatus(
                mode=self.mode,
                model_available=True,
                model_version=self.model_version,
                backend="ultralytics-yolo",
                weights_path=self.weights_path,
                status_message="Trained YOLO-compatible weights loaded and ready.",
            )
        if not ULTRALYTICS_INSTALLED:
            msg = "Awaiting model installation: ultralytics runtime not installed."
        elif not self.weights_path:
            msg = "Awaiting model installation or training: weights path not configured."
        elif not Path(self.weights_path).is_file():
            msg = f"Awaiting model installation: weights file not found at {self.weights_path}."
        else:
            msg = self._load_error or "Model unavailable."

        return ModelStatus(
            mode=self.mode,
            model_available=False,
            model_version=self.model_version,
            backend="ultralytics-yolo",
            weights_path=self.weights_path,
            status_message=msg,
        )

    def detect_frame(self, frame: Any) -> list[RawDetection]:
        if not self.is_ready():
            raise RuntimeError(self.status().status_message)

        height, width = frame.shape[:2]
        results = self._model.predict(
            frame,
            conf=settings.uncertain_threshold,
            verbose=False,
        )
        detections: list[RawDetection] = []
        for result in results:
            names = getattr(result, "names", {}) or {}
            boxes = getattr(result, "boxes", None)
            if boxes is None:
                continue
            for box in boxes:
                conf = float(box.conf[0])
                cls_idx = int(box.cls[0])
                cls_label = str(names.get(cls_idx, self.target_label))
                x1, y1, x2, y2 = [float(v) for v in box.xyxy[0]]
                norm_x = max(0.0, min(1.0, x1 / width))
                norm_y = max(0.0, min(1.0, y1 / height))
                norm_w = max(0.0, min(1.0 - norm_x, (x2 - x1) / width))
                norm_h = max(0.0, min(1.0 - norm_y, (y2 - y1) / height))
                detections.append(
                    RawDetection(
                        label=cls_label,
                        confidence=round(conf, 4),
                        x=round(norm_x, 4),
                        y=round(norm_y, 4),
                        width=round(norm_w, 4),
                        height=round(norm_h, 4),
                        uncertain=conf < settings.confidence_threshold,
                    )
                )
        return detections


class ModelRegistry:
    def __init__(self) -> None:
        self._detectors: dict[VisionMode, DetectorBackend] = {
            "flock_vision": YoloCompatibleDetector(
                mode="flock_vision",
                weights_path=settings.flock_model_path,
                model_version=settings.flock_model_version,
                target_label="chicken",
            ),
            "egg_vision": YoloCompatibleDetector(
                mode="egg_vision",
                weights_path=settings.egg_model_path,
                model_version=settings.egg_model_version,
                target_label="egg",
            ),
        }

    def get(self, mode: VisionMode) -> DetectorBackend:
        return self._detectors[mode]

    def register(self, mode: VisionMode, detector: DetectorBackend) -> None:
        self._detectors[mode] = detector

    def statuses(self) -> list[ModelStatus]:
        return [det.status() for det in self._detectors.values()]
