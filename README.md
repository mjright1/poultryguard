# FLOCKORA – The Intelligent Poultry Ecosystem

**Connect • Innovate • Thrive**

FLOCKORA is an offline-capable, multilingual, role-scoped poultry intelligence and value-chain PWA built with React, TypeScript, Vite, Fluent UI v9, modular Node/Express + PostgreSQL services, and a Python FastAPI Computer Vision service.

## Public PWA Preview
When pushed to `main`, `.github/workflows/deploy-pages.yml` builds and publishes the installable PWA to GitHub Pages:
- **Public URL:** https://mjright1.github.io/poultryguard/
- **Offline Support:** Workbox service worker caches the full application shell (`index.html`, JS chunks, CSS, icons, manifest), while IndexedDB + `localStorage` persist farm records, offline LocalVoice educational packs, and pending sync queues on-device.

## Run Locally

### 1. Frontend PWA
```powershell
npm ci
npm run dev
```

### 2. Modular Backend API (`services/api`)
```powershell
cd services/api
npm install
npm test
npm run dev
```

### 3. Python Computer Vision Service (`services/cv-service`, requires Python 3.11+)
```powershell
cd services/cv-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pytest -v
uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
```

## Verification Commands
```powershell
npx tsc --noEmit
npx vitest run
npm run build
```

All simulated integrations, offline demonstration fallbacks, and uninstalled AI/CV model states are explicitly labeled in the UI. Never enter real personal, medical, or financial credentials in demo mode.
