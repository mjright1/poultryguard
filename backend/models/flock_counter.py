from __future__ import annotations

import math
from typing import Any

import mindspore as ms  # type: ignore[import-untyped]
import mindspore.nn as nn  # type: ignore[import-untyped]
import mindspore.ops as ops  # type: ignore[import-untyped]
import numpy as np

VISION_CLASSES = [
    "Normal Flock Count",
    "Crowded / Huddling Anomaly",
    "Egg Collection Active",
]


class FlockVisionCounter(nn.Cell):
    """
    Huawei MindSpore 2.x spatial scene & poultry density screening network paired
    with non-classification spatial region proposal extraction and centroid-distance
    duplicate suppression for session-scoped bird & egg counting.
    """

    def __init__(self, num_classes: int = len(VISION_CLASSES)) -> None:
        super().__init__()
        self.backbone = nn.SequentialCell(
            nn.Conv2d(3, 16, kernel_size=3, stride=1, pad_mode="same"),
            nn.ReLU(),
            nn.MaxPool2d(kernel_size=2, stride=2),
            nn.Conv2d(16, 32, kernel_size=3, stride=1, pad_mode="same"),
            nn.ReLU(),
            nn.MaxPool2d(kernel_size=2, stride=2),
        )
        self.mean_pool = ops.ReduceMean(keep_dims=False)
        self.head = nn.SequentialCell(
            nn.Dense(32, 24),
            nn.ReLU(),
            nn.Dense(24, num_classes),
        )

    def construct(self, x: ms.Tensor) -> ms.Tensor:
        feat = self.backbone(x)
        pooled = self.mean_pool(feat, (2, 3))
        return self.head(pooled)

    @staticmethod
    def extract_and_deduplicate_detections(
        hwc: np.ndarray,
        label: str = "chicken",
        max_boxes: int = 18,
    ) -> dict[str, Any]:
        """
        Extracts grid-level spatial object proposals (64x64 RGB) and suppresses overlapping
        adjacent centroids within the same frame to reduce duplicate bird/egg counts.
        """
        luma = 0.299 * hwc[:, :, 0] + 0.587 * hwc[:, :, 1] + 0.114 * hwc[:, :, 2]
        threshold = float(np.mean(luma) + 0.42 * np.std(luma))
        mask = luma >= threshold

        grid = 8
        cell_h, cell_w = max(1, hwc.shape[0] // grid), max(1, hwc.shape[1] // grid)
        raw_boxes: list[dict[str, Any]] = []

        for gy in range(grid):
            for gx in range(grid):
                patch = mask[gy * cell_h : (gy + 1) * cell_h, gx * cell_w : (gx + 1) * cell_w]
                coverage = float(np.mean(patch)) if patch.size else 0.0
                if coverage >= 0.26:
                    conf = round(min(0.95, 0.56 + coverage * 0.36), 3)
                    raw_boxes.append(
                        {
                            "cx": (gx + 0.5) / grid,
                            "cy": (gy + 0.5) / grid,
                            "x": round(gx / grid, 3),
                            "y": round(gy / grid, 3),
                            "width": round(1 / grid, 3),
                            "height": round(1 / grid, 3),
                            "confidence": conf,
                            "uncertain": conf < 0.68,
                            "crossed_line": (gy / grid) >= 0.52,
                        }
                    )

        # Suppress immediate neighboring duplicate hits (< 0.14 normalized centroid distance)
        deduped: list[dict[str, Any]] = []
        suppressed = 0
        for candidate in sorted(raw_boxes, key=lambda item: item["confidence"], reverse=True):
            too_close = any(
                math.hypot(candidate["cx"] - kept["cx"], candidate["cy"] - kept["cy"]) < 0.14
                for kept in deduped
            )
            if too_close:
                suppressed += 1
                continue
            deduped.append(candidate)
            if len(deduped) >= max_boxes:
                break

        boxes = [
            {
                "track_id": f"trk-{idx + 1:03d}",
                "label": label,
                "confidence": item["confidence"],
                "x": item["x"],
                "y": item["y"],
                "width": item["width"],
                "height": item["height"],
                "uncertain": item["uncertain"],
                "crossed_line": item["crossed_line"],
            }
            for idx, item in enumerate(deduped)
        ]

        # Estimate activity/lethargy signal from spatial dispersion of detections
        if len(deduped) >= 3:
            spread = float(np.std([d["cx"] for d in deduped]) + np.std([d["cy"] for d in deduped]))
            lethargy_watch = spread < 0.24
        else:
            spread = 0.0
            lethargy_watch = False

        return {
            "boxes": boxes,
            "duplicate_suppressed": suppressed,
            "spatial_dispersion": round(spread, 3),
            "lethargy_or_huddling_watch": lethargy_watch,
        }


# Backward-compatible alias preserved for existing imports/tests
FlockVisionNet = FlockVisionCounter
