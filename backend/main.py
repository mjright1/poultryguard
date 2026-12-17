from __future__ import annotations

import json
import logging
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Literal

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from .config import settings
from .database import (
    AlertORM,
    DiseaseOutbreakORM,
    FarmLogORM,
    FarmRecordORM,
    FinancialEvidenceORM,
    HerbalRemedyORM,
    SaccoCreditLedgerORM,
    VisionAnalysisORM,
    WasteListingORM,
    compute_evidence_hash,
    get_db,
    init_db,
)
from .inference_mindspore import get_inference_engine
from .schemas import (
    AlertCreatePayload,
    AlertStatusPatch,
    CreditDecisionPatch,
    CreditLedgerPayload,
    DiseaseOutbreakPayload,
    FlockCreatePayload,
    WasteListingCreatePayload,
)
from .services import ObsStorageService, evaluate_outbreak_risk_zones

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("flockora.api")

obs_service = ObsStorageService(settings)
ALLOWED_IMAGE_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp", "application/octet-stream"}


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    init_db()
    get_inference_engine()
    logger.info(
        "FLOCKORA API initialized (db=%s, obs=%s)",
        settings.database_engine_label,
        "huawei_obs" if settings.obs_configured else "local_fallback",
    )
    yield


app = FastAPI(
    title="FLOCKORA Huawei Cloud + MindSpore API",
    version="1.1.0",
    description=(
        "FastAPI + Huawei MindSpore 2.x + Huawei OBS + GaussDB/PostgreSQL-compatible "
        "backend for FLOCKORA — Smart Flock. Stronger Future."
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


async def _read_validated_upload(file: UploadFile) -> bytes:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded media file is empty.")
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(status_code=413, detail=f"Uploaded file exceeds {settings.max_upload_mb} MB limit.")
    ctype = (file.content_type or "application/octet-stream").lower()
    if ctype not in ALLOWED_IMAGE_CONTENT_TYPES and not ctype.startswith("image/"):
        raise HTTPException(status_code=415, detail=f"Unsupported upload content-type '{ctype}'. Upload JPEG/PNG/WEBP image.")
    return content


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
                "model_version": f"MindSpore {ms_status['mindspore_version']} FlockVisionCounter",
                "backend": "huawei-mindspore-2x",
                "weights_path": ms_status["vision_ckpt_path"],
                "status_message": (
                    "MindSpore FlockVisionCounter .ckpt loaded."
                    if ms_status["vision_model_loaded"]
                    else "Awaiting MindSpore .ckpt training."
                ),
            },
            {
                "mode": "egg_vision",
                "model_available": ms_status["vision_model_loaded"],
                "model_version": f"MindSpore {ms_status['mindspore_version']} FlockVisionCounter-EggZone",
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


@app.post("/api/v1/disease/predict")
@app.post("/api/v1/disease/analyze")
async def predict_disease_image(
    file: UploadFile = File(...),
    farm_id: str = Form("farm-fortportal-1"),
    farm_name: str = Form("Kabarole Rwenzori Poultry Hub"),
    district: str = Form("Fort Portal / Kabarole"),
    latitude: float = Form(0.6710),
    longitude: float = Form(30.2750),
    notes: str = Form(""),
    preferred_language: str = Form("en"),
    radius_km: float = Form(15.0),
    db: Session = Depends(get_db),
):
    content = await _read_validated_upload(file)
    storage = obs_service.upload_bytes(content, file.filename or "droppings.jpg", folder="disease-images")
    engine = get_inference_engine()

    try:
        prediction = engine.predict_disease(content)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Invalid image payload: {exc}") from exc

    predicted_label = prediction["predicted_label"]
    confidence = prediction["confidence"]
    model_available = bool(prediction.get("model_available", False))

    all_herbs = (
        db.query(HerbalRemedyORM)
        .filter(HerbalRemedyORM.review_status == "approved_for_educational_publication")
        .all()
    )
    matched_herbs = [h for h in all_herbs if predicted_label in (h.target_conditions or "")] or all_herbs[:2]

    lang_key = preferred_language if preferred_language in ("en", "lg", "nyn", "ttj") else "en"
    herbal_guidance = []
    for h in matched_herbs:
        local_names = json.loads(h.local_names_json or "{}")
        uses = json.loads(h.documented_uses_json or "{}")
        safety = json.loads(h.safety_warnings_json or "{}")
        vet = json.loads(h.veterinary_guidance_json or "{}")
        herbal_guidance.append(
            {
                "id": h.id,
                "common_name": h.common_name,
                "scientific_name": h.scientific_name,
                "local_name": local_names.get(lang_key) or h.common_name,
                "region": h.availability_region,
                "documented_use": uses.get(lang_key) or uses.get("en", ""),
                "safety_warning": safety.get(lang_key) or safety.get("en", ""),
                "veterinary_guidance": vet.get(lang_key) or vet.get("en", ""),
            }
        )

    risk_zones = evaluate_outbreak_risk_zones(latitude, longitude, radius_km=radius_km)

    outbreak_id = f"dis-ms-{uuid.uuid4().hex[:8]}"
    severity = "Elevated" if (model_available and predicted_label != "Healthy") else "Low"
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

    if model_available and predicted_label != "Healthy" and confidence >= 0.45:
        db.add(
            AlertORM(
                id=f"alert-{uuid.uuid4().hex[:8]}",
                title=f"MindSpore Suspected {predicted_label} ({farm_name})",
                detail=(
                    f"Screen confidence {int(confidence * 100)}% on {storage.uri}. "
                    f"{risk_zones['nearby_count']} nearby registered farm(s) within {radius_km:.0f} km. "
                    "Suspected risk only — escalate to a licensed District Veterinarian."
                ),
                severity="High" if confidence >= 0.7 else "Medium",
                category="Health observation",
                status="Open",
                source="mindspore-disease-net",
            )
        )

    db.commit()
    logger.info("Disease scan persisted outbreak_id=%s label=%s obs=%s", outbreak_id, predicted_label, storage.storage_mode)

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
        "geospatial_risk_zones": risk_zones,
        "recommended_actions": [
            "Treat result as Suspected Risk (Unverified) pending licensed Veterinary verification.",
            "Enforce footbath disinfection and check drinker/feed line hygiene in the target poultry house.",
            *(
                ["Quarantine suspected birds immediately and schedule Veterinary fecal/swab sample check."]
                if model_available and predicted_label != "Healthy"
                else []
            ),
        ],
        "herbal_support": herbal_guidance,
    }


# ---------------------------------------------------------------------------
# 2. Flock & Egg Vision Inference + Counting Routes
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
    content = await _read_validated_upload(file)
    storage = obs_service.upload_bytes(content, file.filename or "frame.jpg", folder="vision-frames")
    engine = get_inference_engine()

    try:
        res = engine.analyze_vision_frame(content, mode=mode)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not decode visual frame: {exc}") from exc

    session_id = f"ms-cv-{uuid.uuid4().hex[:8]}"
    model_available = bool(res.get("model_available", False))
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
        status="awaiting_review" if model_available else "model_unavailable",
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
        "model_available": model_available,
        "processing_status": "awaiting_review" if model_available else "model_unavailable",
        "status_message": (
            f"{res['framework']} analyzed frame ({res['scene_classification']}). Human count review enabled."
            if model_available
            else "MindSpore vision checkpoint unavailable — run backend/train_mindspore.py first."
        ),
        "original_detected_count": res["detected_count"],
        "uncertain_detections": res["uncertain_detections"],
        "duplicate_suppressed": res.get("duplicate_suppressed", 0),
        "lethargy_or_huddling_watch": res.get("lethargy_or_huddling_watch", False),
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


@app.post("/api/v1/flock/count")
@app.post("/api/v1/vision/analyze")
async def analyze_vision_upload(
    file: UploadFile = File(...),
    mode: Literal["flock_vision", "egg_vision"] = Form("flock_vision"),
    farm_id: str = Form("farm-fortportal-1"),
    farm_name: str = Form("Kabarole Rwenzori Poultry Hub"),
    house_id: str = Form("house-1"),
    house_name: str = Form("House 1"),
    db: Session = Depends(get_db),
):
    return await _handle_vision_analysis(mode, file, farm_id, farm_name, house_id, house_name, db)


@app.post("/cv/v1/sessions/flock")
async def cv_flock_alias(
    file: UploadFile = File(...),
    farm_id: str = Form("farm-fortportal-1"),
    farm_name: str = Form("Kabarole Rwenzori Poultry Hub"),
    house_id: str = Form("house-1"),
    house_name: str = Form("House 1"),
    db: Session = Depends(get_db),
):
    return await _handle_vision_analysis("flock_vision", file, farm_id, farm_name, house_id, house_name, db)


@app.post("/cv/v1/sessions/egg")
async def cv_egg_alias(
    file: UploadFile = File(...),
    farm_id: str = Form("farm-fortportal-1"),
    farm_name: str = Form("Kabarole Rwenzori Poultry Hub"),
    house_id: str = Form("house-1"),
    house_name: str = Form("House 1"),
    db: Session = Depends(get_db),
):
    return await _handle_vision_analysis("egg_vision", file, farm_id, farm_name, house_id, house_name, db)


# ---------------------------------------------------------------------------
# 3. Persisted Farm Production, Outbreaks, Alerts, Herbs, Credit & Waste
# ---------------------------------------------------------------------------


@app.get("/api/v1/farm/production")
def get_farm_production_overview(db: Session = Depends(get_db)):
    farms = db.query(FarmRecordORM).all()
    logs = db.query(FarmLogORM).order_by(FarmLogORM.created_at.desc()).all()
    vision_rows = db.query(VisionAnalysisORM).order_by(VisionAnalysisORM.created_at.desc()).limit(10).all()
    open_alerts = db.query(AlertORM).filter(AlertORM.status == "Open").count()
    total_birds = sum(r.bird_count for r in logs)
    total_feed_kg = round(sum(r.feed_used_kg for r in logs), 1)
    total_mortality = sum(r.mortality_count for r in logs)

    return {
        "database_engine": settings.database_engine_label,
        "summary": {
            "registered_farms": len(farms),
            "active_flock_logs": len(logs),
            "total_recorded_birds": total_birds,
            "total_feed_used_kg": total_feed_kg,
            "recorded_mortality": total_mortality,
            "vision_sessions_logged": len(vision_rows),
            "open_alerts": open_alerts,
        },
        "farms": [
            {
                "id": f.id,
                "farmName": f.farm_name,
                "district": f.district,
                "ownerName": f.owner_name,
                "farmType": f.farm_type,
                "latitude": f.latitude,
                "longitude": f.longitude,
                "houseCount": f.house_count,
            }
            for f in farms
        ],
        "recent_flocks": [
            {
                "id": r.id,
                "farmId": r.farm_id,
                "farmName": r.farm_name,
                "house": r.house_name,
                "breed": r.breed,
                "birds": r.bird_count,
                "targetPercent": r.target_percent,
                "health": r.health_status,
                "recordedAt": r.recorded_at,
            }
            for r in logs[:8]
        ],
    }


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


@app.get("/api/v1/outbreaks")
@app.get("/api/v1/disease/reports")
def list_disease_reports(
    radius_km: float = Query(15.0, ge=1.0, le=100.0),
    db: Session = Depends(get_db),
):
    rows = db.query(DiseaseOutbreakORM).order_by(DiseaseOutbreakORM.created_at.desc()).all()
    items = []
    for r in rows:
        risk_zones = evaluate_outbreak_risk_zones(r.latitude, r.longitude, radius_km=radius_km)
        items.append(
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
                "nearbyFarmsAtRisk": risk_zones["farms_at_risk"],
            }
        )
    return items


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


@app.get("/api/v1/herbs")
@app.get("/api/v1/herbal/remedies")
def list_herbal_remedies(
    lang: Literal["en", "lg", "nyn", "ttj"] = Query("en"),
    db: Session = Depends(get_db),
):
    rows = db.query(HerbalRemedyORM).filter(
        HerbalRemedyORM.review_status == "approved_for_educational_publication"
    ).all()
    results = []
    for r in rows:
        local_names = json.loads(r.local_names_json or "{}")
        uses = json.loads(r.documented_uses_json or "{}")
        safety = json.loads(r.safety_warnings_json or "{}")
        vet = json.loads(r.veterinary_guidance_json or "{}")
        results.append(
            {
                "id": r.id,
                "commonName": r.common_name,
                "scientificName": r.scientific_name,
                "localizedName": local_names.get(lang) or r.common_name,
                "localNames": local_names,
                "availabilityRegion": r.availability_region,
                "localizedUse": uses.get(lang) or uses.get("en", ""),
                "documentedUses": uses,
                "localizedSafety": safety.get(lang) or safety.get("en", ""),
                "safetyWarnings": safety,
                "localizedVetGuidance": vet.get(lang) or vet.get("en", ""),
                "veterinaryGuidance": vet,
                "reviewStatus": r.review_status,
                "targetConditions": r.target_conditions,
            }
        )
    return results


@app.get("/api/v1/finance/credit-profile")
def get_finance_credit_profile(
    farm_id: str = Query("farm-kawempe-1"),
    db: Session = Depends(get_db),
):
    logs = db.query(FarmLogORM).filter(FarmLogORM.farm_id == farm_id).all()
    if not logs:
        logs = db.query(FarmLogORM).all()
    total_birds = sum(r.bird_count for r in logs)
    evidence_rows = (
        db.query(FinancialEvidenceORM)
        .filter(FinancialEvidenceORM.farm_id == farm_id)
        .order_by(FinancialEvidenceORM.created_at.desc())
        .all()
    )
    ledger_rows = db.query(SaccoCreditLedgerORM).order_by(SaccoCreditLedgerORM.created_at.desc()).all()
    consented_evidence = [e for e in evidence_rows if e.consent_granted]

    return {
        "farm_id": farm_id,
        "credential_disclaimer": (
            "Flockora Credit Coin is a traceable digital production-evidence credential — "
            "not a cryptocurrency or automatic loan guarantee. Financial institutions retain independent lending authority."
        ),
        "live_production_evidence": {
            "recorded_birds": total_birds,
            "active_flock_logs": len(logs),
        },
        "consented_evidence_records": [
            {
                "id": e.id,
                "institution_name": e.institution_name,
                "trust_score": e.trust_score,
                "assessed_value_ugx": e.assessed_value_ugx,
                "consent_granted": e.consent_granted,
                "prev_hash": e.prev_hash,
                "record_hash": e.record_hash,
                "evidence_summary": e.evidence_summary,
                "ledger_integrity_note": "SHA-256 hash chain makes unauthorized edits detectable (not claimed as full blockchain).",
            }
            for e in consented_evidence
        ],
        "credit_applications_count": len(ledger_rows),
        "applications": [
            {
                "id": r.id,
                "certificateId": r.certificate_id,
                "institutionName": r.institution_name,
                "requestedAmountUgx": r.requested_amount_ugx,
                "trustScoreAtSubmission": r.trust_score,
                "status": r.status,
                "nextMonitoringDate": r.next_monitoring_date,
                "consentGranted": r.consent_granted,
            }
            for r in ledger_rows[:10]
        ],
    }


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

    latest = db.query(FinancialEvidenceORM).order_by(FinancialEvidenceORM.created_at.desc()).first()
    prev_hash = latest.record_hash if latest else "GENESIS"
    raw = f"{app_id}|{payload.farm_name}|{payload.institution_name}|{payload.trust_score}|{payload.requested_amount_ugx}|consent={payload.consent_granted}"
    db.add(
        FinancialEvidenceORM(
            id=f"EV-{uuid.uuid4().hex[:8].upper()}",
            farm_id="farm-kawempe-1",
            institution_name=payload.institution_name,
            trust_score=payload.trust_score,
            assessed_value_ugx=payload.requested_amount_ugx,
            consent_granted=payload.consent_granted,
            prev_hash=prev_hash,
            record_hash=compute_evidence_hash(raw, prev_hash),
            evidence_summary=payload.purpose or "Loan / Credit Coin evidence submission",
        )
    )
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


@app.get("/api/v1/waste/listings")
def list_waste_resources(db: Session = Depends(get_db)):
    rows = db.query(WasteListingORM).order_by(WasteListingORM.created_at.desc()).all()
    return {
        "biosecurity_rule": "Dead or diseased poultry must NEVER enter waste/manure/biogas streams; escalate mortality via veterinary biosecurity protocols.",
        "listings": [
            {
                "id": w.id,
                "farmId": w.farm_id,
                "farmName": w.farm_name,
                "title": w.title,
                "streamType": w.stream_type,
                "region": w.region,
                "estimatedKg": w.estimated_kg,
                "measuredKg": w.measured_kg,
                "priceUgx": w.price_ugx,
                "buyerPartner": w.buyer_partner,
                "status": w.status,
            }
            for w in rows
        ],
    }


@app.post("/api/v1/waste/listings")
def create_waste_listing(payload: WasteListingCreatePayload, db: Session = Depends(get_db)):
    rec_id = payload.id or f"WASTE-{uuid.uuid4().hex[:6].upper()}"
    row = WasteListingORM(
        id=rec_id,
        farm_id=payload.farm_id,
        farm_name=payload.farm_name,
        title=payload.title,
        stream_type=payload.stream_type,
        region=payload.region,
        estimated_kg=payload.estimated_kg,
        measured_kg=payload.measured_kg,
        price_ugx=payload.price_ugx,
        buyer_partner=payload.buyer_partner,
        status=payload.status,
    )
    db.merge(row)
    db.commit()
    return {"ok": True, "id": rec_id, "status": row.status}
