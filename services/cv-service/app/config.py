from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class CVSettings:
    host: str = os.getenv("CV_HOST", "0.0.0.0")
    port: int = int(os.getenv("CV_PORT", "8001"))
    allowed_origins: tuple[str, ...] = tuple(
        origin.strip()
        for origin in os.getenv(
            "CV_ALLOWED_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
        ).split(",")
        if origin.strip()
    )
    upload_dir: Path = Path(os.getenv("CV_UPLOAD_DIR", "./data/uploads"))
    flock_model_path: str | None = os.getenv("FLOCK_MODEL_PATH") or None
    egg_model_path: str | None = os.getenv("EGG_MODEL_PATH") or None
    flock_model_version: str = os.getenv("FLOCK_MODEL_VERSION", "uninstalled")
    egg_model_version: str = os.getenv("EGG_MODEL_VERSION", "uninstalled")
    confidence_threshold: float = float(os.getenv("CV_CONFIDENCE_THRESHOLD", "0.45"))
    uncertain_threshold: float = float(os.getenv("CV_UNCERTAIN_THRESHOLD", "0.25"))
    sample_every_n_frames: int = int(os.getenv("CV_SAMPLE_EVERY_N_FRAMES", "5"))
    max_upload_mb: int = int(os.getenv("CV_MAX_UPLOAD_MB", "250"))


settings = CVSettings()
