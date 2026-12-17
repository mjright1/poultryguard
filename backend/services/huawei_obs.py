from __future__ import annotations

import logging
import re
import uuid
from dataclasses import dataclass
from pathlib import Path

from obs import ObsClient  # type: ignore[import-untyped]

from ..config import BackendSettings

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
    Uploads and retrieves poultry media & farm evidence via Huawei Cloud OBS
    (`esdk-obs-python`) when HUAWEI_OBS_* environment variables are configured,
    with an explicit local `backend/uploads/` fallback for offline development.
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
                        detail="Uploaded to Huawei Cloud OBS bucket.",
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

        target_path = self.cfg.upload_dir / object_key
        target_path.parent.mkdir(parents=True, exist_ok=True)
        target_path.write_bytes(content)

        return StoredObjectResult(
            storage_mode="local_fallback",
            object_key=object_key,
            uri=f"/uploads/{object_key}",
            size_bytes=len(content),
            detail="Stored in local backend/uploads/ development fallback (OBS credentials not configured).",
        )

    def read_bytes(self, object_key: str) -> bytes | None:
        safe_key = object_key.lstrip("/").removeprefix("uploads/")
        if self.cfg.obs_configured:
            client: ObsClient | None = None
            try:
                client = ObsClient(
                    access_key_id=self.cfg.huawei_obs_ak,
                    secret_access_key=self.cfg.huawei_obs_sk,
                    server=self.cfg.huawei_obs_endpoint,
                )
                resp = client.getObject(
                    bucketName=self.cfg.huawei_obs_bucket,
                    objectKey=safe_key,
                    loadStreamInMemory=True,
                )
                if getattr(resp, "status", 500) < 300 and getattr(resp.body, "buffer", None):
                    return bytes(resp.body.buffer)
            except Exception as exc:  # pragma: no cover
                logger.warning("Huawei OBS read_bytes failed (%s); checking local uploads/.", exc)
            finally:
                if client is not None:
                    try:
                        client.close()
                    except Exception:
                        pass

        local_path = (self.cfg.upload_dir / safe_key).resolve()
        upload_root = self.cfg.upload_dir.resolve()
        if upload_root in local_path.parents and local_path.is_file():
            return local_path.read_bytes()
        return None
