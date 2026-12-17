from __future__ import annotations

import logging
import re
import uuid
from dataclasses import dataclass
from pathlib import Path

from obs import ObsClient  # type: ignore[import-untyped]

from .config import BackendSettings

logger = logging.getLogger("flockora.obs")


@dataclass
class StoredObjectResult:
    storage_mode: str  # "huawei_obs" | "local_fallback"
    object_key: str
    uri: str
    size_bytes: int
    detail: str


def _sanitize_filename(filename: str) -> str:
    name = Path(filename or "upload.jpg").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", name)
    return cleaned or "upload.jpg"


class ObsStorageService:
    """
    Uploads poultry images & videos to Huawei Cloud Object Storage Service (OBS)
    using esdk-obs-python when credentials are present, with automatic local
    backend/uploads/ fallback for offline/competition demo execution.
    """

    def __init__(self, cfg: BackendSettings) -> None:
        self.cfg = cfg

    def upload_bytes(self, content: bytes, filename: str, folder: str = "poultry-media") -> StoredObjectResult:
        safe_name = _sanitize_filename(filename)
        object_key = f"{folder}/{uuid.uuid4().hex[:12]}_{safe_name}"

        if self.cfg.obs_configured:
            client: ObsClient | None = None
            try:
                client = ObsClient(
                    access_key_id=self.cfg.huawei_obs_ak,
                    secret_access_key=self.cfg.huawei_obs_sk,
                    server=self.cfg.huawei_obs_endpoint,
                )
                resp = client.putContent(
                    bucketName=self.cfg.huawei_obs_bucket,
                    objectKey=object_key,
                    content=content,
                )
                if getattr(resp, "status", 500) < 300:
                    return StoredObjectResult(
                        storage_mode="huawei_obs",
                        object_key=object_key,
                        uri=f"obs://{self.cfg.huawei_obs_bucket}/{object_key}",
                        size_bytes=len(content),
                        detail="Uploaded directly to Huawei Cloud OBS.",
                    )
                logger.warning("OBS upload returned HTTP %s; falling back to local storage.", getattr(resp, "status", "unknown"))
            except Exception as exc:  # pragma: no cover - network error fallback
                logger.warning("Huawei Cloud OBS unreachable (%s); storing locally instead.", exc)
            finally:
                if client is not None:
                    try:
                        client.close()
                    except Exception:
                        pass

        # Automatic local uploads/ fallback when offline or unconfigured
        target_path = self.cfg.upload_dir / object_key
        target_path.parent.mkdir(parents=True, exist_ok=True)
        target_path.write_bytes(content)

        return StoredObjectResult(
            storage_mode="local_fallback",
            object_key=object_key,
            uri=f"/uploads/{object_key}",
            size_bytes=len(content),
            detail=(
                "Stored in local backend/uploads/ fallback (configure HUAWEI_OBS_* env vars to push to Huawei Cloud OBS)."
            ),
        )
