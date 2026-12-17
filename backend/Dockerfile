FROM python:3.10-slim

WORKDIR /app

# System libraries required by MindSpore CPU & Pillow image decoding
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    libgl1 \
    libglib2.0-0 \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt /app/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/backend/requirements.txt

COPY backend /app/backend

ENV PYTHONUNBUFFERED=1
ENV MINDSPORE_DEVICE_TARGET=CPU
ENV MINDSPORE_DISEASE_CKPT=/app/backend/checkpoints/poultry_disease_mindspore.ckpt
ENV MINDSPORE_VISION_CKPT=/app/backend/checkpoints/flock_vision_mindspore.ckpt

# Generate synthetic pipeline test checkpoints in backend/checkpoints/ if not mounted
RUN python -m backend.train_mindspore --epochs 12

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://localhost:8000/health || exit 1

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
