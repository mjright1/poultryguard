from __future__ import annotations

import mindspore as ms  # type: ignore[import-untyped]
import mindspore.nn as nn  # type: ignore[import-untyped]
import mindspore.ops as ops  # type: ignore[import-untyped]

DISEASE_CLASSES = [
    "Healthy",
    "Newcastle Disease",
    "Coccidiosis",
    "Salmonella",
]


class FlockoraDiseaseNet(nn.Cell):
    """
    Huawei MindSpore 2.x convolutional neural network for poultry droppings & visual
    symptom screening (64x64 RGB input -> 4 risk screening logits).

    Screens risk across Healthy, Newcastle Disease, Coccidiosis, and Salmonella.
    Outputs are AI screening signals only and must never be treated as a confirmed
    veterinary diagnosis.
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
        x = self.mean_pool(x, (2, 3))
        return self.classifier(x)


# Backward-compatible alias preserved for existing imports/tests
PoultryDiseaseNet = FlockoraDiseaseNet
