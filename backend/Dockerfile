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

# Generate starter .ckpt weights if not mounted from a custom training volume
RUN python -m backend.train_mindspore --epochs 12

EXPOSE 8000

CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
