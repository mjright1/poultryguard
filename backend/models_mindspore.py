from __future__ import annotations

import mindspore as ms  # type: ignore[import-untyped]
import mindspore.nn as nn  # type: ignore[import-untyped]
import mindspore.ops as ops  # type: ignore[import-untyped]


DISEASE_CLASSES = [
    "Healthy",
    "Coccidiosis Risk",
    "Newcastle Risk",
    "Respiratory Stress Risk",
]

VISION_CLASSES = [
    "Normal Flock Count",
    "Crowded / Huddling Anomaly",
    "Egg Collection Active",
]


class PoultryDiseaseNet(nn.Cell):
    """
    Huawei MindSpore 2.x convolutional neural network for poultry droppings
    & external visual symptom risk screening (64x64 RGB input -> 4 logits).
    """

    def __init__(self, num_classes: int = len(DISEASE_CLASSES)) -> None:
        super().__init__()
        self.features = nn.SequentialCell(
            nn.Conv2d(3, 16, kernel_size=3, stride=1, pad_mode="same"),
            nn.BatchNorm2d(16),
            nn.ReLU(),
            nn.MaxPool2d(kernel_size=2, stride=2),
            nn.Conv2d(16, 32, kernel_size=3, stride=1, pad_mode="same"),
            nn.BatchNorm2d(32),
            nn.ReLU(),
            nn.MaxPool2d(kernel_size=2, stride=2),
            nn.Conv2d(32, 64, kernel_size=3, stride=1, pad_mode="same"),
            nn.BatchNorm2d(64),
            nn.ReLU(),
            nn.MaxPool2d(kernel_size=2, stride=2),
        )
        self.mean_pool = ops.ReduceMean(keep_dims=False)
        self.classifier = nn.SequentialCell(
            nn.Dense(64, 32),
            nn.ReLU(),
            nn.Dense(32, num_classes),
        )

    def construct(self, x: ms.Tensor) -> ms.Tensor:
        x = self.features(x)
        # Global spatial average pooling over H and W dimensions -> [N, 64]
        x = self.mean_pool(x, (2, 3))
        return self.classifier(x)


class FlockVisionNet(nn.Cell):
    """
    Huawei MindSpore 2.x dual-head network for Flock & Egg Vision frame inspection
    (64x64 RGB input -> 3 scene logits + normalized density score).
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
