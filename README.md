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
Place verified poultry disease & flock images into structured subfolders under `backend/dataset/train/` and `backend/dataset/val/`, or run directly to generate a labeled synthetic demonstration dataset (`synthetic_pipeline_demo`) for testing the training pipeline and producing checkpoints for `FlockoraDiseaseNet` and `FlockVisionCounter`:

```powershell
python -m backend.train_mindspore --epochs 12
```

This writes reproducible checkpoints + metrics metadata to:
- `backend/checkpoints/poultry_disease_mindspore.ckpt` (+ `.meta.json`)
- `backend/checkpoints/flock_vision_mindspore.ckpt` (+ `.meta.json`)

> **Important Disclosure:** If trained using the starter synthetic generator (`synthetic_pipeline_demo`), weights validate pipeline execution only and must NOT be represented as clinically accurate veterinary disease diagnostics.

### 4. Start the FastAPI + MindSpore Backend
```powershell
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```
- API Docs (Swagger UI): `http://localhost:8000/docs`
- Health Check: `GET http://localhost:8000/health` & `GET http://localhost:8000/api/v1/health`
- Core Versioned Endpoints (`/api/v1`):
  - `POST /api/v1/disease/predict` (`FlockoraDiseaseNet`: Healthy, Newcastle Disease, Coccidiosis, Salmonella + OBS upload + Fort Portal geospatial risk scan)
  - `POST /api/v1/flock/count` (`FlockVisionCounter`: bird/egg counting + duplicate suppression + activity signal)
  - `GET /api/v1/outbreaks` (persisted district outbreak coordinates + nearby farm proximity radius)
  - `GET /api/v1/herbs?lang=en|lg|nyn|ttj` (approved multilingual herbal reference records)
  - `GET /api/v1/farm/production` (Page 1 farms, flock logs, vision counts, open alerts)
  - `GET /api/v1/finance/credit-profile` (Page 4 digital farm asset profile + hash-chained evidence records)
  - `GET /api/v1/waste/listings` & `POST /api/v1/waste/listings` (Page 5 estimated vs measured manure, compost & biogas listings)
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

## Deploying on Huawei Cloud ECS (8-Step Guide)

1. **Prepare a Huawei Cloud ECS Instance:** Provision Ubuntu 22.04 / Huawei Cloud EulerOS (`>= 2 vCPU, 4 GB RAM`) and open Security Group TCP ports `80` (frontend) and `8000` (FastAPI API).
2. **Install Docker & Compose:** Install `docker.io` and `docker-compose-plugin` on the ECS host and clone branch `huawei-backend` of this repository.
3. **Configure Environment Variables:** Copy `.env.example` to `.env` cleanly without committing secrets:
   ```env
   POSTGRES_PASSWORD=replace_with_strong_password
   DATABASE_URL=postgresql+psycopg2://flockora_user:<password>@<GAUSSDB_PRIVATE_IP>:8000/flockora
   HUAWEI_OBS_AK=your_access_key
   HUAWEI_OBS_SK=your_secret_key
   HUAWEI_OBS_ENDPOINT=https://obs.af-south-1.myhuaweicloud.com
   HUAWEI_OBS_BUCKET=flockora-poultry-media
   VITE_API_URL=http://<ECS_PUBLIC_IP>:8000
   ALLOWED_ORIGINS=http://<ECS_PUBLIC_IP>,https://poultryguard-7bdc.vercel.app
   ```
4. **Connect Huawei Cloud GaussDB (PostgreSQL-compatible):** Point `DATABASE_URL` to your private GaussDB VPC endpoint (or leave `db` container enabled in `docker-compose.yml` for PostgreSQL 16 compatibility testing).
5. **Configure Huawei Cloud OBS:** Create a private OBS bucket (`flockora-poultry-media`), create an IAM keypair with OBS PutObject/GetObject permissions only, and populate `HUAWEI_OBS_*`.
6. **Build and Start Containers:**
   ```bash
   docker compose up -d --build
   ```
7. **Verify the Deployed API:**
   ```bash
   curl -fsS http://localhost:8000/health
   curl -fsS http://localhost:8000/api/v1/farm/production
   ```
8. **Monitor Logs & Service Health:**
   ```bash
   docker compose ps
   docker compose logs -f backend
   ```

> **Verification Boundary:** Live Huawei Cloud ECS, GaussDB, and OBS connections must be verified only after provisioning valid cloud credentials; local runs default safely to SQLite (`backend/flockora.db`) and `backend/uploads/`.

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
