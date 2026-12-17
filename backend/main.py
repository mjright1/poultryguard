from __future__ import annotations

import json
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Literal

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .config import settings
from .database import (
    AlertORM,
    DiseaseOutbreakORM,
    FarmLogORM,
    HerbalRemedyORM,
    SaccoCreditLedgerORM,
    VisionAnalysisORM,
    get_db,
    init_db,
)
from .inference_mindspore import get_inference_engine
from .obs_storage import ObsStorageService

obs_service = ObsStorageService(settings)


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    init_db()
    get_inference_engine()
    yield


app = FastAPI(
    title="FLOCKORA Huawei Cloud + MindSpore API",
    version="1.0.0",
    description=(
        "Production-ready FastAPI + Huawei MindSpore 2.x + Huawei OBS + GaussDB/PostgreSQL "
        "backend for FLOCKORA Intelligent Poultry Ecosystem."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "PUT", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

settings.upload_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(settings.upload_dir)), name="uploads")


# ---------------------------------------------------------------------------
# Pydantic Schemas matching FLOCKORA Frontend Contracts
# ---------------------------------------------------------------------------


class FlockCreatePayload(BaseModel):
    id: str | None = None
    farm_id: str = "farm-kawempe-1"
    farm_name: str = "Kawempe Farm"
    house_name: str = "House 1"
    flock_id: str | None = None
    breed: str
    bird_count: int = Field(ge=0)
    target_percent: int = Field(default=90, ge=0, le=100)
    health_status: str = "Healthy"
    feed_used_kg: float = Field(default=0.0, ge=0.0)
    mortality_count: int = Field(default=0, ge=0)
    observation: str = ""
    recorded_at: str | None = None


class DiseaseOutbreakPayload(BaseModel):
    id: str | None = None
    title: str
    scope: str = "regional_shared"
    district: str = "Kampala / Kawempe"
    latitude: float = 0.3691
    longitude: float = 32.5668
    symptom_category: str = "respiratory_distress"
    observed_signs: str = ""
    affected_birds: int = Field(default=1, ge=1)
    mortality_reported: int = Field(default=0, ge=0)
    verification_status: str = "suspected_unverified"
    warning_level: str = "Elevated"
    consent_shared: bool = True
    reported_at: str | None = None


class AlertCreatePayload(BaseModel):
    id: str | None = None
    title: str
    detail: str
    severity: Literal["High", "Medium", "Low"] = "Medium"
    category: str = "Environment"
    status: Literal["Open", "Acknowledged", "Snoozed", "Resolved"] = "Open"


class AlertStatusPatch(BaseModel):
    status: Literal["Open", "Acknowledged", "Snoozed", "Resolved"]


class CreditLedgerPayload(BaseModel):
    id: str | None = None
    certificate_id: str = ""
    farmer_name: str
    farm_name: str
    institution_name: str
    request_type: str = "input_credit"
    emergency_category: str = ""
    requested_amount_ugx: int = Field(ge=1000)
    trust_score: int = Field(default=75, ge=0, le=100)
    bcs_digest: str = ""
    purpose: str = ""
    consent_granted: bool = True
    next_monitoring_date: str | None = None


class CreditDecisionPatch(BaseModel):
    status: Literal["Approved", "Rejected", "Pending independent assessment"]
    interest_rate_percent: float | None = Field(default=None, ge=0.0, le=60.0)
    next_monitoring_date: str | None = None


# ---------------------------------------------------------------------------
# Health & Service Readiness
# ---------------------------------------------------------------------------


@app.get("/health")
@app.get("/api/v1/health")
def health_check():
    engine = get_inference_engine()
    ms_status = engine.status()
    return {
        "status": "ok",
        "service": "flockora-mindspore-fastapi",
        "database_engine": settings.database_engine_label,
        "obs_mode": "huawei_obs" if settings.obs_configured else "local_fallback",
        "mindspore": ms_status,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/cv/v1/health")
def cv_compatible_health():
    ms_status = get_inference_engine().status()
    return {
        "service": "flockora-cv-service",
        "status": "ok",
        "opencv_available": True,
        "ultralytics_available": False,
        "mindspore_available": True,
        "models": [
            {
                "mode": "flock_vision",
                "model_available": ms_status["vision_model_loaded"],
                "model_version": f"MindSpore {ms_status['mindspore_version']} FlockVisionNet",
                "backend": "huawei-mindspore-2x",
                "weights_path": ms_status["vision_ckpt_path"],
                "status_message": (
                    "MindSpore FlockVisionNet .ckpt loaded."
                    if ms_status["vision_model_loaded"]
                    else "Awaiting MindSpore .ckpt training."
                ),
            },
            {
                "mode": "egg_vision",
                "model_available": ms_status["vision_model_loaded"],
                "model_version": f"MindSpore {ms_status['mindspore_version']} EggZoneNet",
                "backend": "huawei-mindspore-2x",
                "weights_path": ms_status["vision_ckpt_path"],
                "status_message": (
                    "MindSpore EggVision checkpoint loaded."
                    if ms_status["vision_model_loaded"]
                    else "Awaiting MindSpore .ckpt training."
                ),
            },
        ],
    }


# ---------------------------------------------------------------------------
# 1. Disease Classification + OBS Upload + Herbal Guidance + Outbreak DB
# ---------------------------------------------------------------------------


@app.post("/api/v1/disease/analyze")
async def analyze_disease_image(
    file: UploadFile = File(...),
    farm_id: str = Form("farm-kawempe-1"),
    farm_name: str = Form("Kawempe Farm"),
    district: str = Form("Kampala / Kawempe"),
    latitude: float = Form(0.3691),
    longitude: float = Form(32.5668),
    notes: str = Form(""),
    preferred_language: str = Form("en"),
    db: Session = Depends(get_db),
):
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")

    storage = obs_service.upload_bytes(content, file.filename or "droppings.jpg", folder="disease-images")
    engine = get_inference_engine()
    try:
        prediction = engine.predict_disease(content)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Invalid image payload: {exc}") from exc

    predicted_label = prediction["predicted_label"]
    confidence = prediction["confidence"]

    # Match relevant reviewed herbal guidance from DB
    all_herbs = db.query(HerbalRemedyORM).filter(
        HerbalRemedyORM.review_status == "approved_for_educational_publication"
    ).all()
    matched_herbs = [
        h for h in all_herbs if predicted_label in (h.target_conditions or "")
    ] or all_herbs[:2]

    lang_key = preferred_language if preferred_language in ("en", "lg", "nyn", "ttj") else "en"
    herbal_guidance = []
    for h in matched_herbs:
        local_names = json.loads(h.local_names_json or "{}")
        uses = json.loads(h.documented_uses_json or "{}")
        safety = json.loads(h.safety_warnings_json or "{}")
        vet = json.loads(h.veterinary_guidance_json or "{}")
        herbal_guidance.append({
            "id": h.id,
            "common_name": h.common_name,
            "scientific_name": h.scientific_name,
            "local_name": local_names.get(lang_key) or h.common_name,
            "region": h.availability_region,
            "documented_use": uses.get(lang_key) or uses.get("en", ""),
            "safety_warning": safety.get(lang_key) or safety.get("en", ""),
            "veterinary_guidance": vet.get(lang_key) or vet.get("en", ""),
        })

    # Persist outbreak observation in GaussDB / SQLite
    outbreak_id = f"dis-ms-{uuid.uuid4().hex[:8]}"
    severity = "Elevated" if predicted_label != "Healthy" else "Low"
    outbreak = DiseaseOutbreakORM(
        id=outbreak_id,
        title=f"MindSpore Screen: {predicted_label} ({farm_name})",
        scope="own_farm",
        district=district,
        latitude=latitude,
        longitude=longitude,
        symptom_category="digestive_bloody_droppings" if "Coccidiosis" in predicted_label else "respiratory_distress",
        observed_signs=notes.strip() or f"MindSpore classification: {predicted_label} ({int(confidence * 100)}% conf.)",
        affected_birds=1,
        mortality_reported=0,
        verification_status="suspected_unverified",
        warning_level=severity,
        predicted_label=predicted_label,
        confidence=confidence,
        image_storage_uri=storage.uri,
        consent_shared=True,
        reported_at=datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
    )
    db.add(outbreak)

    if predicted_label != "Healthy" and confidence >= 0.45:
        db.add(
            AlertORM(
                id=f"alert-{uuid.uuid4().hex[:8]}",
                title=f"MindSpore Suspected {predicted_label} ({farm_name})",
                detail=(
                    f"Screen confidence {int(confidence * 100)}% on image {storage.uri}. "
                    "Suspected risk only — isolate affected birds and escalate to a District Vet."
                ),
                severity="High" if confidence >= 0.7 else "Medium",
                category="Health observation",
                status="Open",
                source="mindspore-disease-net",
            )
        )

    db.commit()

    return {
        "outbreak_id": outbreak_id,
        "farm_id": farm_id,
        "storage": {
            "mode": storage.storage_mode,
            "uri": storage.uri,
            "object_key": storage.object_key,
            "detail": storage.detail,
        },
        "prediction": prediction,
        "recommended_actions": [
            "Treat result as Suspected Risk (Unverified) pending licensed Veterinary verification.",
            "Enforce footbath disinfection and check drinker/feed line hygiene in the target poultry house.",
            *(["Quarantine suspected birds immediately and schedule Veterinary fecal/swab sample check."] if predicted_label != "Healthy" else []),
        ],
        "herbal_support": herbal_guidance,
    }


# ---------------------------------------------------------------------------
# 2. Flock & Egg Vision Inference + CV Compatible Routes
# ---------------------------------------------------------------------------


async def _handle_vision_analysis(
    mode: Literal["flock_vision", "egg_vision"],
    file: UploadFile,
    farm_id: str,
    farm_name: str,
    house_id: str,
    house_name: str,
    db: Session,
):
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded image/frame is empty.")

    storage = obs_service.upload_bytes(content, file.filename or "frame.jpg", folder="vision-frames")
    engine = get_inference_engine()
    try:
        res = engine.analyze_vision_frame(content, mode=mode)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not decode visual frame: {exc}") from exc

    session_id = f"ms-cv-{uuid.uuid4().hex[:8]}"
    record = VisionAnalysisORM(
        id=session_id,
        mode=mode,
        farm_id=farm_id,
        farm_name=farm_name,
        house_name=house_name,
        original_detected_count=res["detected_count"],
        average_confidence=res["confidence"],
        anomaly_detected=res["anomaly_detected"],
        model_version=res["model_version"],
        image_storage_uri=storage.uri,
        status="awaiting_review",
    )
    db.add(record)
    db.commit()

    return {
        "id": session_id,
        "mode": mode,
        "farm_id": farm_id,
        "farm_name": farm_name,
        "house_id": house_id,
        "house_name": house_name,
        "video_source": storage.uri,
        "source_type": "recorded_upload",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "model_version": res["model_version"],
        "model_available": True,
        "processing_status": "awaiting_review",
        "status_message": f"{res['framework']} analyzed frame ({res['scene_classification']}). Human count review enabled.",
        "original_detected_count": res["detected_count"],
        "uncertain_detections": res["uncertain_detections"],
        "reviewed_count": None,
        "reviewer": None,
        "reviewed_at": None,
        "average_confidence": res["confidence"],
        "anomaly_detected": res["anomaly_detected"],
        "scene_classification": res["scene_classification"],
        "storage": {
            "mode": storage.storage_mode,
            "uri": storage.uri,
        },
        "sample_frames": [
            {
                "frame_index": 0,
                "timestamp_sec": 0.0,
                "boxes": res["boxes"],
            }
        ],
    }


@app.post("/api/v1/vision/analyze")
async def analyze_vision_upload(
    file: UploadFile = File(...),
    mode: Literal["flock_vision", "egg_vision"] = Form("flock_vision"),
    farm_id: str = Form("farm-kawempe-1"),
    farm_name: str = Form("Kawempe Farm"),
    house_id: str = Form("house-1"),
    house_name: str = Form("House 1"),
    db: Session = Depends(get_db),
):
    return await _handle_vision_analysis(mode, file, farm_id, farm_name, house_id, house_name, db)


@app.post("/cv/v1/sessions/flock")
async def cv_flock_alias(
    file: UploadFile = File(...),
    farm_id: str = Form("farm-kawempe-1"),
    farm_name: str = Form("Kawempe Farm"),
    house_id: str = Form("house-1"),
    house_name: str = Form("House 1"),
    db: Session = Depends(get_db),
):
    return await _handle_vision_analysis("flock_vision", file, farm_id, farm_name, house_id, house_name, db)


@app.post("/cv/v1/sessions/egg")
async def cv_egg_alias(
    file: UploadFile = File(...),
    farm_id: str = Form("farm-kawempe-1"),
    farm_name: str = Form("Kawempe Farm"),
    house_id: str = Form("house-1"),
    house_name: str = Form("House 1"),
    db: Session = Depends(get_db),
):
    return await _handle_vision_analysis("egg_vision", file, farm_id, farm_name, house_id, house_name, db)


# ---------------------------------------------------------------------------
# 3. Persisted Farm Logs, Outbreaks, Alerts, Herbal Remedies & SACCO Credit
# ---------------------------------------------------------------------------


@app.get("/api/v1/flocks")
def list_flock_logs(db: Session = Depends(get_db)):
    rows = db.query(FarmLogORM).order_by(FarmLogORM.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "farmId": r.farm_id,
            "farmName": r.farm_name,
            "house": r.house_name,
            "flockId": r.flock_id,
            "breed": r.breed,
            "birds": r.bird_count,
            "targetPercent": r.target_percent,
            "health": r.health_status,
            "feedUsedKg": r.feed_used_kg,
            "mortality": r.mortality_count,
            "observation": r.observation,
            "recordedAt": r.recorded_at,
        }
        for r in rows
    ]


@app.post("/api/v1/flocks")
def create_or_update_flock_log(payload: FlockCreatePayload, db: Session = Depends(get_db)):
    rec_id = payload.id or f"FLOCK-{uuid.uuid4().hex[:6].upper()}"
    row = FarmLogORM(
        id=rec_id,
        farm_id=payload.farm_id,
        farm_name=payload.farm_name,
        house_name=payload.house_name,
        flock_id=payload.flock_id or rec_id,
        breed=payload.breed,
        bird_count=payload.bird_count,
        target_percent=payload.target_percent,
        health_status=payload.health_status,
        feed_used_kg=payload.feed_used_kg,
        mortality_count=payload.mortality_count,
        observation=payload.observation,
        recorded_at=payload.recorded_at or datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
    )
    db.merge(row)
    db.commit()
    return {"ok": True, "id": rec_id}


@app.get("/api/v1/disease/reports")
def list_disease_reports(db: Session = Depends(get_db)):
    rows = db.query(DiseaseOutbreakORM).order_by(DiseaseOutbreakORM.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "scope": r.scope,
            "district": r.district,
            "latitude": r.latitude,
            "longitude": r.longitude,
            "symptomCategory": r.symptom_category,
            "observedSigns": r.observed_signs,
            "affectedBirds": r.affected_birds,
            "mortalityReported": r.mortality_reported,
            "verificationStatus": r.verification_status,
            "warningLevel": r.warning_level,
            "predictedLabel": r.predicted_label,
            "confidence": r.confidence,
            "imageStorageUri": r.image_storage_uri,
            "consentToShareRegional": r.consent_shared,
            "reportedAt": r.reported_at,
        }
        for r in rows
    ]


@app.post("/api/v1/disease/reports")
def create_disease_report(payload: DiseaseOutbreakPayload, db: Session = Depends(get_db)):
    rep_id = payload.id or f"dis-{uuid.uuid4().hex[:8]}"
    row = DiseaseOutbreakORM(
        id=rep_id,
        title=payload.title,
        scope=payload.scope,
        district=payload.district,
        latitude=payload.latitude,
        longitude=payload.longitude,
        symptom_category=payload.symptom_category,
        observed_signs=payload.observed_signs,
        affected_birds=payload.affected_birds,
        mortality_reported=payload.mortality_reported,
        verification_status="suspected_unverified",
        warning_level=payload.warning_level,
        consent_shared=payload.consent_shared,
        reported_at=payload.reported_at or datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
    )
    db.merge(row)
    db.commit()
    return {"ok": True, "id": rep_id}


@app.get("/api/v1/alerts")
def list_alerts(db: Session = Depends(get_db)):
    rows = db.query(AlertORM).order_by(AlertORM.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "detail": r.detail,
            "severity": r.severity,
            "category": r.category,
            "status": r.status,
            "source": r.source,
        }
        for r in rows
    ]


@app.post("/api/v1/alerts")
def create_alert(payload: AlertCreatePayload, db: Session = Depends(get_db)):
    alert_id = payload.id or f"alert-{uuid.uuid4().hex[:8]}"
    db.merge(
        AlertORM(
            id=alert_id,
            title=payload.title,
            detail=payload.detail,
            severity=payload.severity,
            category=payload.category,
            status=payload.status,
        )
    )
    db.commit()
    return {"ok": True, "id": alert_id}


@app.patch("/api/v1/alerts/{alert_id}")
def update_alert_status(alert_id: str, payload: AlertStatusPatch, db: Session = Depends(get_db)):
    row = db.query(AlertORM).filter(AlertORM.id == alert_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Alert not found.")
    row.status = payload.status
    db.commit()
    return {"ok": True, "id": alert_id, "status": row.status}


@app.get("/api/v1/herbal/remedies")
def list_herbal_remedies(db: Session = Depends(get_db)):
    rows = db.query(HerbalRemedyORM).all()
    return [
        {
            "id": r.id,
            "commonName": r.common_name,
            "scientificName": r.scientific_name,
            "localNames": json.loads(r.local_names_json or "{}"),
            "availabilityRegion": r.availability_region,
            "documentedUses": json.loads(r.documented_uses_json or "{}"),
            "safetyWarnings": json.loads(r.safety_warnings_json or "{}"),
            "veterinaryGuidance": json.loads(r.veterinary_guidance_json or "{}"),
            "reviewStatus": r.review_status,
            "targetConditions": r.target_conditions,
        }
        for r in rows
    ]


@app.get("/api/v1/credit/ledger")
def list_credit_ledger(db: Session = Depends(get_db)):
    rows = db.query(SaccoCreditLedgerORM).order_by(SaccoCreditLedgerORM.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "certificateId": r.certificate_id,
            "farmerName": r.farmer_name,
            "farmName": r.farm_name,
            "institutionName": r.institution_name,
            "requestType": r.request_type,
            "emergencyCategory": r.emergency_category,
            "requestedAmountUgx": r.requested_amount_ugx,
            "trustScoreAtSubmission": r.trust_score,
            "bcsDigest": r.bcs_digest,
            "status": r.status,
            "interestRatePercent": r.interest_rate_percent,
            "nextMonitoringDate": r.next_monitoring_date,
            "purpose": r.purpose,
            "consentGranted": r.consent_granted,
        }
        for r in rows
    ]


@app.post("/api/v1/credit/ledger")
def submit_credit_ledger_entry(payload: CreditLedgerPayload, db: Session = Depends(get_db)):
    app_id = payload.id or f"FCC-APP-{uuid.uuid4().hex[:6].upper()}"
    row = SaccoCreditLedgerORM(
        id=app_id,
        certificate_id=payload.certificate_id,
        farmer_name=payload.farmer_name,
        farm_name=payload.farm_name,
        institution_name=payload.institution_name,
        request_type=payload.request_type,
        emergency_category=payload.emergency_category,
        requested_amount_ugx=payload.requested_amount_ugx,
        trust_score=payload.trust_score,
        bcs_digest=payload.bcs_digest,
        status="Pending independent assessment",
        next_monitoring_date=payload.next_monitoring_date,
        purpose=payload.purpose,
        consent_granted=payload.consent_granted,
    )
    db.merge(row)
    db.commit()
    return {"ok": True, "id": app_id, "status": row.status}


@app.patch("/api/v1/credit/ledger/{application_id}")
def decide_credit_ledger_entry(application_id: str, payload: CreditDecisionPatch, db: Session = Depends(get_db)):
    row = db.query(SaccoCreditLedgerORM).filter(SaccoCreditLedgerORM.id == application_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Credit ledger entry not found.")
    row.status = payload.status
    if payload.interest_rate_percent is not None:
        row.interest_rate_percent = payload.interest_rate_percent
    if payload.next_monitoring_date is not None:
        row.next_monitoring_date = payload.next_monitoring_date
    db.commit()
    return {"ok": True, "id": application_id, "status": row.status}
