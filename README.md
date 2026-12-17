# FLOCKORA – The Intelligent Poultry Ecosystem
### Huawei ICT Competition Innovation Track · Full-Stack Architecture

**Tagline:** *Connect • Innovate • Thrive*  
**Live Prototype:** https://poultryguard-7bdc.vercel.app

---

## System Architecture

FLOCKORA unifies a React + TypeScript + Vite Progressive Web App (offline-capable across 5 integrated poultry ecosystem modules) with a **Python 3.10 FastAPI + Huawei MindSpore 2.x** backend, **Huawei Cloud Object Storage Service (`esdk-obs-python`)**, and **Huawei Cloud GaussDB (PostgreSQL-compatible) SQLAlchemy persistence**:

1. **Smart Poultry Production & Computer Vision** (`/farms`, `/flocks`, `/eggs`, `/portal/vision`, `/sensors`)
2. **Disease Intelligence & Community Protection** (`/disease-intelligence`, `/farm-geo`, `/alerts`) — *MindSpore droppings & visual symptom screening + nearby farm community warnings (suspected until Vet verified)*
3. **Multilingual Herbal Knowledge Centre** (`/portal/herbal-network`, `/localvoice`) — *English, Luganda, Runyankole, Rutooro + reviewed herbal database retaining Latin scientific names*
4. **Financial Inclusion with Flockora Credit Coin** (`/credit-coin`) — *Biological asset valuation, 6-category emergency financing, SACCO consent & monitoring reports*
5. **Circular Economy & Waste-to-Wealth** (`/circular-economy`) — *Automated poultry manure estimator, organic fertilizer lots, and biogas digester sizing*

---

## Judge Reproduction Guide (Local Python 3.10 + MindSpore)

### 1. Prerequisites
- **Node.js 20+** (for the React + Vite frontend)
- **Python 3.10** *(recommended for Huawei MindSpore 2.x CPU wheels on Windows & Linux)*

### 2. Setup Python Virtual Environment & Install MindSpore
```powershell
python -m venv backend\.venv
.\backend\.venv\Scripts\Activate.ps1   # Linux/macOS: source backend/.venv/bin/activate
pip install --upgrade pip
pip install -r backend\requirements.txt
```

### 3. Train Huawei MindSpore 2.x Models (`.ckpt`)
Place poultry disease & flock images into structured subfolders under `backend/dataset/disease/<class_name>/` and `backend/dataset/vision/<class_name>/`, or run directly to auto-generate starter calibration sample images and train both `PoultryDiseaseNet` and `FlockVisionNet`:

```powershell
python -m backend.train_mindspore --epochs 12
```

This saves:
- `backend/models/poultry_disease_mindspore.ckpt` (+ `.meta.json`)
- `backend/models/flock_vision_mindspore.ckpt` (+ `.meta.json`)

### 4. Start the FastAPI + MindSpore Backend
```powershell
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```
- API Docs (Swagger UI): `http://localhost:8000/docs`
- Health Check: `http://localhost:8000/api/v1/health`
- Uploaded media falls back automatically to `backend/uploads/` unless `HUAWEI_OBS_AK`, `HUAWEI_OBS_SK`, `HUAWEI_OBS_ENDPOINT`, and `HUAWEI_OBS_BUCKET` are set.
- Persistence defaults to zero-setup `backend/flockora.db` (SQLite) unless `DATABASE_URL` points to Huawei Cloud GaussDB / PostgreSQL.

### 5. Connect & Run the Frontend
Create `.env` in the repository root (see `.env.example`):
```env
VITE_API_URL=http://localhost:8000
NEXT_PUBLIC_API_URL=http://localhost:8000
```
Then launch the frontend:
```powershell
npm ci
npm run dev
```

---

## Deploying Both Services on Huawei Cloud ECS (Docker Compose)

1. Provision an Ubuntu/EulerOS ECS instance with Docker Engine & Docker Compose plugin.
2. Export Huawei Cloud credentials in `.env`:
   ```env
   POSTGRES_PASSWORD=replace_with_strong_password
   HUAWEI_OBS_AK=your_access_key
   HUAWEI_OBS_SK=your_secret_key
   HUAWEI_OBS_ENDPOINT=https://obs.af-south-1.myhuaweicloud.com
   HUAWEI_OBS_BUCKET=flockora-poultry-media
   VITE_API_URL=http://<ECS_PUBLIC_IP>:8000
   NEXT_PUBLIC_API_URL=http://<ECS_PUBLIC_IP>:8000
   ```
3. Build and start PostgreSQL/GaussDB-compatible DB, MindSpore backend, and Vite Nginx frontend:
   ```bash
   docker compose up -d --build
   ```

---

## Verification Commands

### Backend (MindSpore + FastAPI + OBS + SQLAlchemy)
```powershell
.\backend\.venv\Scripts\python.exe -m pytest backend\tests\test_api_and_mindspore.py -v
```

### Frontend (TypeScript + Vitest + PWA Build)
```powershell
npx tsc --noEmit
npx vitest run
npm run build
```

All starter calibration model weights, simulated partner integrations, and engineering manure/biogas estimates are explicitly labeled in both API metadata and the UI. MindSpore visual screening outputs are non-diagnostic indicators requiring licensed Veterinary confirmation.
