from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

import mindspore as ms  # type: ignore[import-untyped]
import mindspore.dataset as ds  # type: ignore[import-untyped]
import mindspore.nn as nn  # type: ignore[import-untyped]
import numpy as np
from PIL import Image, ImageDraw

from .config import BACKEND_ROOT
from .models_mindspore import DISEASE_CLASSES, VISION_CLASSES, FlockVisionNet, PoultryDiseaseNet

DEFAULT_DATASET_DIR = BACKEND_ROOT / "dataset"
DEFAULT_MODELS_DIR = BACKEND_ROOT / "models"


def _class_dir_name(label: str) -> str:
    return label.lower().replace("/", "_").replace(" ", "_")


def ensure_sample_dataset(dataset_root: Path) -> None:
    """
    Creates a structured starter image dataset folder for competition reproduction
    when real field droppings/coop photos are not yet placed in backend/dataset/.
    """
    rng = np.random.default_rng(42)
    disease_palette = {
        "Healthy": (118, 98, 72),
        "Coccidiosis Risk": (168, 44, 42),
        "Newcastle Risk": (54, 132, 62),
        "Respiratory Stress Risk": (172, 146, 94),
    }

    for label, base_rgb in disease_palette.items():
        cls_dir = dataset_root / "disease" / _class_dir_name(label)
        cls_dir.mkdir(parents=True, exist_ok=True)
        existing = list(cls_dir.glob("*.jpg")) + list(cls_dir.glob("*.png"))
        if len(existing) >= 12:
            continue
        for idx in range(12):
            img_arr = np.clip(
                rng.normal(loc=base_rgb, scale=18.0, size=(64, 64, 3)),
                0,
                255,
            ).astype(np.uint8)
            img = Image.fromarray(img_arr, mode="RGB")
            draw = ImageDraw.Draw(img)
            cx, cy = int(rng.integers(18, 46)), int(rng.integers(18, 46))
            accent = (
                min(255, base_rgb[0] + 35),
                max(0, base_rgb[1] - 15),
                max(0, base_rgb[2] - 10),
            )
            draw.ellipse([cx - 10, cy - 8, cx + 10, cy + 8], fill=accent)
            img.save(cls_dir / f"sample_{idx:02d}.jpg", quality=90)

    vision_specs = {
        "Normal Flock Count": (6, (215, 200, 175)),
        "Crowded / Huddling Anomaly": (14, (195, 135, 110)),
        "Egg Collection Active": (9, (240, 224, 198)),
    }
    for label, (blobs, dot_rgb) in vision_specs.items():
        cls_dir = dataset_root / "vision" / _class_dir_name(label)
        cls_dir.mkdir(parents=True, exist_ok=True)
        existing = list(cls_dir.glob("*.jpg")) + list(cls_dir.glob("*.png"))
        if len(existing) >= 12:
            continue
        for idx in range(12):
            bg = np.clip(rng.normal(loc=(76, 88, 64), scale=12.0, size=(64, 64, 3)), 0, 255).astype(np.uint8)
            img = Image.fromarray(bg, mode="RGB")
            draw = ImageDraw.Draw(img)
            for _ in range(blobs):
                x = int(rng.integers(6, 56))
                y = int(rng.integers(6, 56))
                draw.ellipse([x - 4, y - 3, x + 4, y + 3], fill=dot_rgb)
            img.save(cls_dir / f"sample_{idx:02d}.jpg", quality=90)


class ImageFolderSource:
    """Iterable dataset source for mindspore.dataset.GeneratorDataset."""

    def __init__(self, task_dir: Path, class_names: list[str]) -> None:
        self.samples: list[tuple[np.ndarray, int]] = []
        for idx, name in enumerate(class_names):
            cls_dir = task_dir / _class_dir_name(name)
            if not cls_dir.is_dir():
                continue
            for img_path in sorted(list(cls_dir.glob("*.jpg")) + list(cls_dir.glob("*.jpeg")) + list(cls_dir.glob("*.png"))):
                with Image.open(img_path) as im:
                    rgb = im.convert("RGB").resize((64, 64))
                    arr = np.asarray(rgb, dtype=np.float32) / 255.0
                    chw = np.transpose(arr, (2, 0, 1))
                    self.samples.append((chw, idx))
        if not self.samples:
            raise RuntimeError(f"No training images found under {task_dir}.")

    def __getitem__(self, index: int) -> tuple[np.ndarray, np.int32]:
        img, label = self.samples[index]
        return img, np.int32(label)

    def __len__(self) -> int:
        return len(self.samples)

    def __iter__(self) -> Iterator[tuple[np.ndarray, np.int32]]:
        for idx in range(len(self.samples)):
            yield self[idx]


def _train_single_network(
    net: nn.Cell,
    dataset_subdir: Path,
    class_names: list[str],
    ckpt_path: Path,
    epochs: int,
    learning_rate: float,
    weights_origin: str,
) -> dict:
    source = ImageFolderSource(dataset_subdir, class_names)
    ms_dataset = ds.GeneratorDataset(
        source=source,
        column_names=["image", "label"],
        shuffle=True,
    )
    ms_dataset = ms_dataset.batch(batch_size=8, drop_remainder=False)

    loss_fn = nn.SoftmaxCrossEntropyWithLogits(sparse=True, reduction="mean")
    optimizer = nn.Adam(net.trainable_params(), learning_rate=learning_rate)

    def forward_fn(inputs: ms.Tensor, targets: ms.Tensor) -> ms.Tensor:
        logits = net(inputs)
        return loss_fn(logits, targets)

    grad_fn = ms.value_and_grad(forward_fn, None, optimizer.parameters)
    net.set_train(True)
    final_loss = 0.0

    for epoch in range(epochs):
        epoch_losses: list[float] = []
        for batch_images, batch_labels in ms_dataset.create_tuple_iterator():
            loss, grads = grad_fn(batch_images, batch_labels)
            optimizer(grads)
            epoch_losses.append(float(loss.asnumpy()))
        final_loss = float(np.mean(epoch_losses)) if epoch_losses else 0.0
        print(f"  [Epoch {epoch + 1}/{epochs}] {ckpt_path.name} loss={final_loss:.4f}")

    net.set_train(False)
    ckpt_path.parent.mkdir(parents=True, exist_ok=True)
    ms.save_checkpoint(net, str(ckpt_path))

    meta = {
        "checkpoint": ckpt_path.name,
        "classes": class_names,
        "sample_count": len(source),
        "epochs": epochs,
        "final_loss": round(final_loss, 4),
        "mindspore_version": ms.__version__,
        "weights_origin": weights_origin,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    meta_path = ckpt_path.with_suffix(".meta.json")
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return meta


def train_all_models(
    dataset_dir: Path = DEFAULT_DATASET_DIR,
    models_dir: Path = DEFAULT_MODELS_DIR,
    epochs: int = 12,
    bootstrap_if_missing: bool = True,
) -> dict:
    ms.set_context(mode=ms.PYNATIVE_MODE, device_target="CPU")

    weights_origin = "custom-image-dataset"
    if bootstrap_if_missing:
        disease_dir = dataset_dir / "disease"
        has_images = disease_dir.is_dir() and any(disease_dir.rglob("*.jpg"))
        if not has_images:
            weights_origin = "bootstrap-calibration-samples"
        ensure_sample_dataset(dataset_dir)

    disease_net = PoultryDiseaseNet(num_classes=len(DISEASE_CLASSES))
    vision_net = FlockVisionNet(num_classes=len(VISION_CLASSES))

    print("[FLOCKORA MindSpore] Training PoultryDiseaseNet...")
    disease_meta = _train_single_network(
        net=disease_net,
        dataset_subdir=dataset_dir / "disease",
        class_names=DISEASE_CLASSES,
        ckpt_path=models_dir / "poultry_disease_mindspore.ckpt",
        epochs=epochs,
        learning_rate=0.004,
        weights_origin=weights_origin,
    )

    print("[FLOCKORA MindSpore] Training FlockVisionNet...")
    vision_meta = _train_single_network(
        net=vision_net,
        dataset_subdir=dataset_dir / "vision",
        class_names=VISION_CLASSES,
        ckpt_path=models_dir / "flock_vision_mindspore.ckpt",
        epochs=epochs,
        learning_rate=0.004,
        weights_origin=weights_origin,
    )
    return {"disease": disease_meta, "vision": vision_meta}


def main() -> None:
    parser = argparse.ArgumentParser(description="Train FLOCKORA Huawei MindSpore 2.x vision checkpoints.")
    parser.add_argument("--dataset-dir", type=Path, default=DEFAULT_DATASET_DIR)
    parser.add_argument("--models-dir", type=Path, default=DEFAULT_MODELS_DIR)
    parser.add_argument("--epochs", type=int, default=12)
    parser.add_argument("--no-bootstrap", action="store_true")
    args = parser.parse_args()

    result = train_all_models(
        dataset_dir=args.dataset_dir,
        models_dir=args.models_dir,
        epochs=args.epochs,
        bootstrap_if_missing=not args.no_bootstrap,
    )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
