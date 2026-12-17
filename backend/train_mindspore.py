from __future__ import annotations

import argparse
import json
import os
import stat
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

import mindspore as ms  # type: ignore[import-untyped]
import mindspore.dataset as ds  # type: ignore[import-untyped]
import mindspore.nn as nn  # type: ignore[import-untyped]
import numpy as np
from PIL import Image, ImageDraw

from .config import BACKEND_ROOT
from .models import DISEASE_CLASSES, VISION_CLASSES, FlockVisionCounter, FlockoraDiseaseNet

DEFAULT_DATASET_DIR = BACKEND_ROOT / "dataset"
DEFAULT_CHECKPOINTS_DIR = BACKEND_ROOT / "checkpoints"
DEFAULT_MODELS_DIR = BACKEND_ROOT / "models"


def _class_dir_name(label: str) -> str:
    return label.lower().replace("/", "_").replace(" ", "_")


def ensure_pipeline_demo_dataset(dataset_root: Path) -> None:
    """
    Creates an explicitly labeled synthetic demonstration dataset under
    `backend/dataset/train/` and `backend/dataset/val/` strictly for verifying
    the MindSpore training/validation/checkpoint pipeline when verified field
    poultry photos are not yet installed.
    """
    rng = np.random.default_rng(2026)
    disease_palette = {
        "Healthy": (118, 98, 72),
        "Newcastle Disease": (54, 132, 62),
        "Coccidiosis": (168, 44, 42),
        "Salmonella": (176, 152, 88),
    }

    for split, samples_per_class in (("train", 12), ("val", 4)):
        for label, base_rgb in disease_palette.items():
            cls_dir = dataset_root / split / "disease" / _class_dir_name(label)
            cls_dir.mkdir(parents=True, exist_ok=True)
            existing = list(cls_dir.glob("*.jpg")) + list(cls_dir.glob("*.png"))
            if len(existing) >= samples_per_class:
                continue
            for idx in range(samples_per_class):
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
                img.save(cls_dir / f"demo_{split}_{idx:02d}.jpg", quality=90)

        vision_specs = {
            "Normal Flock Count": (6, (215, 200, 175)),
            "Crowded / Huddling Anomaly": (14, (195, 135, 110)),
            "Egg Collection Active": (9, (240, 224, 198)),
        }
        for label, (blobs, dot_rgb) in vision_specs.items():
            cls_dir = dataset_root / split / "vision" / _class_dir_name(label)
            cls_dir.mkdir(parents=True, exist_ok=True)
            existing = list(cls_dir.glob("*.jpg")) + list(cls_dir.glob("*.png"))
            if len(existing) >= samples_per_class:
                continue
            for idx in range(samples_per_class):
                bg = np.clip(rng.normal(loc=(76, 88, 64), scale=12.0, size=(64, 64, 3)), 0, 255).astype(np.uint8)
                img = Image.fromarray(bg, mode="RGB")
                draw = ImageDraw.Draw(img)
                for _ in range(blobs):
                    x = int(rng.integers(6, 56))
                    y = int(rng.integers(6, 56))
                    draw.ellipse([x - 4, y - 3, x + 4, y + 3], fill=dot_rgb)
                img.save(cls_dir / f"demo_{split}_{idx:02d}.jpg", quality=90)


class ImageFolderSource:
    """Iterable image dataset source for mindspore.dataset.GeneratorDataset."""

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
            raise RuntimeError(f"No training/validation images found under {task_dir}.")

    def __getitem__(self, index: int) -> tuple[np.ndarray, np.int32]:
        img, label = self.samples[index]
        return img, np.int32(label)

    def __len__(self) -> int:
        return len(self.samples)

    def __iter__(self) -> Iterator[tuple[np.ndarray, np.int32]]:
        for idx in range(len(self.samples)):
            yield self[idx]


def _evaluate_split(net: nn.Cell, dataset_dir: Path, class_names: list[str]) -> tuple[float, float]:
    val_source = ImageFolderSource(dataset_dir, class_names)
    val_ds = ds.GeneratorDataset(source=val_source, column_names=["image", "label"], shuffle=False).batch(
        batch_size=8, drop_remainder=False
    )
    loss_fn = nn.SoftmaxCrossEntropyWithLogits(sparse=True, reduction="mean")
    net.set_train(False)
    losses: list[float] = []
    correct = 0
    total = 0
    for imgs, labels in val_ds.create_tuple_iterator():
        logits = net(imgs)
        losses.append(float(loss_fn(logits, labels).asnumpy()))
        preds = np.argmax(logits.asnumpy(), axis=1)
        targets = labels.asnumpy()
        correct += int(np.sum(preds == targets))
        total += int(targets.shape[0])
    val_loss = float(np.mean(losses)) if losses else 0.0
    val_acc = float(correct / total) if total > 0 else 0.0
    return round(val_loss, 4), round(val_acc, 4)


def _train_single_network(
    net: nn.Cell,
    train_dir: Path,
    val_dir: Path,
    class_names: list[str],
    ckpt_path: Path,
    epochs: int,
    learning_rate: float,
    dataset_kind: str,
) -> dict:
    train_source = ImageFolderSource(train_dir, class_names)
    train_ds = ds.GeneratorDataset(source=train_source, column_names=["image", "label"], shuffle=True).batch(
        batch_size=8, drop_remainder=False
    )

    loss_fn = nn.SoftmaxCrossEntropyWithLogits(sparse=True, reduction="mean")
    optimizer = nn.Adam(net.trainable_params(), learning_rate=learning_rate)

    def forward_fn(inputs: ms.Tensor, targets: ms.Tensor) -> ms.Tensor:
        logits = net(inputs)
        return loss_fn(logits, targets)

    grad_fn = ms.value_and_grad(forward_fn, None, optimizer.parameters)
    final_train_loss = 0.0
    val_loss, val_acc = 0.0, 0.0

    for epoch in range(epochs):
        net.set_train(True)
        epoch_losses: list[float] = []
        for batch_images, batch_labels in train_ds.create_tuple_iterator():
            loss, grads = grad_fn(batch_images, batch_labels)
            optimizer(grads)
            epoch_losses.append(float(loss.asnumpy()))
        final_train_loss = float(np.mean(epoch_losses)) if epoch_losses else 0.0
        val_loss, val_acc = _evaluate_split(net, val_dir, class_names)
        print(
            f"  [Epoch {epoch + 1}/{epochs}] {ckpt_path.name} "
            f"train_loss={final_train_loss:.4f} val_loss={val_loss:.4f} val_acc={val_acc:.4f}"
        )

    net.set_train(False)
    ckpt_path.parent.mkdir(parents=True, exist_ok=True)
    if ckpt_path.exists():
        try:
            os.chmod(ckpt_path, stat.S_IWRITE | stat.S_IREAD)
            ckpt_path.unlink()
        except OSError:
            pass
    ms.save_checkpoint(net, str(ckpt_path))

    meta = {
        "checkpoint": ckpt_path.name,
        "model_class": net.__class__.__name__,
        "classes": class_names,
        "train_samples": len(train_source),
        "epochs": epochs,
        "final_train_loss": round(final_train_loss, 4),
        "val_loss": val_loss,
        "val_accuracy_on_split": val_acc,
        "mindspore_version": ms.__version__,
        "weights_origin": dataset_kind,
        "pipeline_disclosure": (
            "Synthetic pipeline demonstration weights ONLY — not calibrated on verified clinical poultry images."
            if dataset_kind == "synthetic_pipeline_demo"
            else "Trained on supplied image dataset directory."
        ),
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    meta_path = ckpt_path.with_suffix(".meta.json")
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return meta


def train_all_models(
    dataset_dir: Path = DEFAULT_DATASET_DIR,
    models_dir: Path = DEFAULT_CHECKPOINTS_DIR,
    epochs: int = 12,
    bootstrap_if_missing: bool = True,
) -> dict:
    ms.set_context(mode=ms.PYNATIVE_MODE, device_target="CPU")

    dataset_kind = "custom_dataset"
    train_disease_dir = dataset_dir / "train" / "disease"
    has_real_images = train_disease_dir.is_dir() and any(train_disease_dir.rglob("*.jpg"))
    if bootstrap_if_missing and not has_real_images:
        dataset_kind = "synthetic_pipeline_demo"
        ensure_pipeline_demo_dataset(dataset_dir)
    elif has_real_images:
        # Heuristic check for auto-generated demo prefixes
        sample_names = [p.name for p in train_disease_dir.rglob("*.jpg")]
        if sample_names and all(name.startswith("demo_") for name in sample_names):
            dataset_kind = "synthetic_pipeline_demo"

    disease_net = FlockoraDiseaseNet(num_classes=len(DISEASE_CLASSES))
    vision_net = FlockVisionCounter(num_classes=len(VISION_CLASSES))

    print("[FLOCKORA MindSpore] Training FlockoraDiseaseNet (train/ & val/ splits)...")
    disease_ckpt = models_dir / "poultry_disease_mindspore.ckpt"
    disease_meta = _train_single_network(
        net=disease_net,
        train_dir=dataset_dir / "train" / "disease",
        val_dir=dataset_dir / "val" / "disease",
        class_names=DISEASE_CLASSES,
        ckpt_path=disease_ckpt,
        epochs=epochs,
        learning_rate=0.004,
        dataset_kind=dataset_kind,
    )

    print("[FLOCKORA MindSpore] Training FlockVisionCounter (train/ & val/ splits)...")
    vision_ckpt = models_dir / "flock_vision_mindspore.ckpt"
    vision_meta = _train_single_network(
        net=vision_net,
        train_dir=dataset_dir / "train" / "vision",
        val_dir=dataset_dir / "val" / "vision",
        class_names=VISION_CLASSES,
        ckpt_path=vision_ckpt,
        epochs=epochs,
        learning_rate=0.004,
        dataset_kind=dataset_kind,
    )

    return {"disease": disease_meta, "vision": vision_meta}


def main() -> None:
    parser = argparse.ArgumentParser(description="Train FLOCKORA Huawei MindSpore 2.x vision checkpoints.")
    parser.add_argument("--dataset-dir", type=Path, default=DEFAULT_DATASET_DIR)
    parser.add_argument("--models-dir", type=Path, default=DEFAULT_CHECKPOINTS_DIR)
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
