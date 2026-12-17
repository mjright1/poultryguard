from __future__ import annotations

import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parent
REPO_ROOT = BACKEND_ROOT.parent


class BackendSettings(BaseSettings):
    """Central configuration loaded from environment variables or backend/.env."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = f"sqlite:///{(BACKEND_ROOT / 'flockora.db').as_posix()}"

    huawei_obs_ak: str = ""
    huawei_obs_sk: str = ""
    huawei_obs_endpoint: str = ""
    huawei_obs_bucket: str = ""

    mindspore_device_target: str = "CPU"
    mindspore_disease_ckpt: str = str(BACKEND_ROOT / "checkpoints" / "poultry_disease_mindspore.ckpt")
    mindspore_vision_ckpt: str = str(BACKEND_ROOT / "checkpoints" / "flock_vision_mindspore.ckpt")

    allowed_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:3000,https://poultryguard-7bdc.vercel.app,https://mjright1.github.io"
    )
    max_upload_mb: int = 25

    @property
    def upload_dir(self) -> Path:
        return BACKEND_ROOT / "uploads"

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    @property
    def obs_configured(self) -> bool:
        return bool(
            self.huawei_obs_ak.strip()
            and self.huawei_obs_sk.strip()
            and self.huawei_obs_endpoint.strip()
            and self.huawei_obs_bucket.strip()
        )

    @property
    def database_engine_label(self) -> str:
        url = self.database_url.lower()
        if url.startswith("postgresql") or url.startswith("postgres"):
            return "Huawei Cloud GaussDB / PostgreSQL"
        return "Local SQLite (Zero-Setup Fallback)"


def _resolve_default_ckpt(filename: str) -> str:
    ckpt_candidate = BACKEND_ROOT / "checkpoints" / filename
    if ckpt_candidate.is_file():
        return str(ckpt_candidate)
    models_candidate = BACKEND_ROOT / "models" / filename
    if models_candidate.is_file():
        return str(models_candidate)
    return str(ckpt_candidate)


def get_settings() -> BackendSettings:
    # Support standard uppercase env vars directly even if instantiated dynamically in tests
    return BackendSettings(
        database_url=os.getenv("DATABASE_URL") or f"sqlite:///{(BACKEND_ROOT / 'flockora.db').as_posix()}",
        huawei_obs_ak=os.getenv("HUAWEI_OBS_AK", ""),
        huawei_obs_sk=os.getenv("HUAWEI_OBS_SK", ""),
        huawei_obs_endpoint=os.getenv("HUAWEI_OBS_ENDPOINT", ""),
        huawei_obs_bucket=os.getenv("HUAWEI_OBS_BUCKET", ""),
        mindspore_device_target=os.getenv("MINDSPORE_DEVICE_TARGET", "CPU"),
        mindspore_disease_ckpt=os.getenv(
            "MINDSPORE_DISEASE_CKPT",
            _resolve_default_ckpt("poultry_disease_mindspore.ckpt"),
        ),
        mindspore_vision_ckpt=os.getenv(
            "MINDSPORE_VISION_CKPT",
            _resolve_default_ckpt("flock_vision_mindspore.ckpt"),
        ),
    )


settings = get_settings()
