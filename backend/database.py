from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from typing import Generator

from sqlalchemy import Boolean, DateTime, Float, Integer, String, Text, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class FarmLogORM(Base):
    __tablename__ = "flockora_farm_logs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    farm_id: Mapped[str] = mapped_column(String(64), index=True, default="farm-kawempe-1")
    farm_name: Mapped[str] = mapped_column(String(160), default="Kawempe Farm")
    house_name: Mapped[str] = mapped_column(String(120), default="House 1")
    flock_id: Mapped[str] = mapped_column(String(64), default="FLOCK-A1")
    breed: Mapped[str] = mapped_column(String(120), default="Kuroiler")
    bird_count: Mapped[int] = mapped_column(Integer, default=0)
    target_percent: Mapped[int] = mapped_column(Integer, default=90)
    health_status: Mapped[str] = mapped_column(String(64), default="Healthy")
    feed_used_kg: Mapped[float] = mapped_column(Float, default=0.0)
    mortality_count: Mapped[int] = mapped_column(Integer, default=0)
    observation: Mapped[str] = mapped_column(Text, default="")
    recorded_at: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class DiseaseOutbreakORM(Base):
    __tablename__ = "flockora_disease_outbreaks"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(220))
    scope: Mapped[str] = mapped_column(String(32), default="own_farm")
    district: Mapped[str] = mapped_column(String(140), default="Kampala / Kawempe")
    latitude: Mapped[float] = mapped_column(Float, default=0.3691)
    longitude: Mapped[float] = mapped_column(Float, default=32.5668)
    symptom_category: Mapped[str] = mapped_column(String(80), default="respiratory_distress")
    observed_signs: Mapped[str] = mapped_column(Text, default="")
    affected_birds: Mapped[int] = mapped_column(Integer, default=1)
    mortality_reported: Mapped[int] = mapped_column(Integer, default=0)
    verification_status: Mapped[str] = mapped_column(String(48), default="suspected_unverified")
    warning_level: Mapped[str] = mapped_column(String(32), default="Elevated")
    predicted_label: Mapped[str] = mapped_column(String(120), default="Awaiting Scan")
    confidence: Mapped[float] = mapped_column(Float, default=0.0)
    image_storage_uri: Mapped[str] = mapped_column(String(512), default="")
    consent_shared: Mapped[bool] = mapped_column(Boolean, default=True)
    reported_at: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class HerbalRemedyORM(Base):
    __tablename__ = "flockora_herbal_remedies"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    common_name: Mapped[str] = mapped_column(String(140))
    scientific_name: Mapped[str] = mapped_column(String(180))
    local_names_json: Mapped[str] = mapped_column(Text, default="{}")
    availability_region: Mapped[str] = mapped_column(String(180), default="Fort Portal & Central Uganda")
    documented_uses_json: Mapped[str] = mapped_column(Text, default="{}")
    safety_warnings_json: Mapped[str] = mapped_column(Text, default="{}")
    veterinary_guidance_json: Mapped[str] = mapped_column(Text, default="{}")
    review_status: Mapped[str] = mapped_column(String(64), default="approved_for_educational_publication")
    target_conditions: Mapped[str] = mapped_column(String(240), default="general")


class SaccoCreditLedgerORM(Base):
    __tablename__ = "flockora_credit_ledger"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    certificate_id: Mapped[str] = mapped_column(String(80), default="")
    farmer_name: Mapped[str] = mapped_column(String(160))
    farm_name: Mapped[str] = mapped_column(String(160))
    institution_name: Mapped[str] = mapped_column(String(180))
    request_type: Mapped[str] = mapped_column(String(48), default="input_credit")
    emergency_category: Mapped[str] = mapped_column(String(80), default="")
    requested_amount_ugx: Mapped[int] = mapped_column(Integer)
    trust_score: Mapped[int] = mapped_column(Integer, default=75)
    bcs_digest: Mapped[str] = mapped_column(String(128), default="")
    status: Mapped[str] = mapped_column(String(64), default="Pending independent assessment")
    interest_rate_percent: Mapped[float | None] = mapped_column(Float, nullable=True)
    next_monitoring_date: Mapped[str | None] = mapped_column(String(32), nullable=True)
    purpose: Mapped[str] = mapped_column(Text, default="")
    consent_granted: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class AlertORM(Base):
    __tablename__ = "flockora_alerts"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    detail: Mapped[str] = mapped_column(Text)
    severity: Mapped[str] = mapped_column(String(24), default="Medium")
    category: Mapped[str] = mapped_column(String(48), default="Environment")
    status: Mapped[str] = mapped_column(String(32), default="Open")
    source: Mapped[str] = mapped_column(String(64), default="mindspore-backend")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class VisionAnalysisORM(Base):
    __tablename__ = "flockora_vision_sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    mode: Mapped[str] = mapped_column(String(32), default="flock_vision")
    farm_id: Mapped[str] = mapped_column(String(64), default="farm-kawempe-1")
    farm_name: Mapped[str] = mapped_column(String(160), default="Kawempe Farm")
    house_name: Mapped[str] = mapped_column(String(120), default="House 1")
    original_detected_count: Mapped[int] = mapped_column(Integer, default=0)
    reviewed_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    average_confidence: Mapped[float] = mapped_column(Float, default=0.0)
    anomaly_detected: Mapped[bool] = mapped_column(Boolean, default=False)
    model_version: Mapped[str] = mapped_column(String(120), default="mindspore-flock-v1")
    image_storage_uri: Mapped[str] = mapped_column(String(512), default="")
    status: Mapped[str] = mapped_column(String(32), default="awaiting_review")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class FarmRecordORM(Base):
    __tablename__ = "flockora_farms"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    farm_name: Mapped[str] = mapped_column(String(160))
    district: Mapped[str] = mapped_column(String(140), default="Fort Portal / Kabarole")
    owner_name: Mapped[str] = mapped_column(String(140), default="Samuel Wasswa")
    farm_type: Mapped[str] = mapped_column(String(80), default="Layer & Broiler Mixed")
    latitude: Mapped[float] = mapped_column(Float, default=0.6710)
    longitude: Mapped[float] = mapped_column(Float, default=30.2750)
    house_count: Mapped[int] = mapped_column(Integer, default=3)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class WasteListingORM(Base):
    __tablename__ = "flockora_waste_listings"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    farm_id: Mapped[str] = mapped_column(String(64), index=True, default="farm-fortportal-1")
    farm_name: Mapped[str] = mapped_column(String(160), default="Kabarole Rwenzori Poultry Hub")
    title: Mapped[str] = mapped_column(String(220))
    stream_type: Mapped[str] = mapped_column(String(48), default="fertilizer_compost")
    region: Mapped[str] = mapped_column(String(140), default="Fort Portal / Kabarole")
    estimated_kg: Mapped[float] = mapped_column(Float, default=0.0)
    measured_kg: Mapped[float] = mapped_column(Float, default=0.0)
    price_ugx: Mapped[int] = mapped_column(Integer, default=25000)
    buyer_partner: Mapped[str] = mapped_column(String(180), default="")
    status: Mapped[str] = mapped_column(String(48), default="Available")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class FinancialEvidenceORM(Base):
    """
    Cryptographic hash-chained audit ledger for farmer-consented production evidence
    and Credit Coin assessments (makes unauthorized edits detectable; not claimed as full blockchain).
    """

    __tablename__ = "flockora_financial_evidence"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    farm_id: Mapped[str] = mapped_column(String(64), index=True)
    institution_name: Mapped[str] = mapped_column(String(180))
    trust_score: Mapped[int] = mapped_column(Integer, default=75)
    assessed_value_ugx: Mapped[int] = mapped_column(Integer, default=0)
    consent_granted: Mapped[bool] = mapped_column(Boolean, default=True)
    prev_hash: Mapped[str] = mapped_column(String(64), default="GENESIS")
    record_hash: Mapped[str] = mapped_column(String(64))
    evidence_summary: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


def compute_evidence_hash(payload: str, prev_hash: str = "GENESIS") -> str:
    return hashlib.sha256(f"{prev_hash}|{payload}".encode("utf-8")).hexdigest()


def _create_engine_for_url(url: str):
    connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
    return create_engine(url, connect_args=connect_args, future=True)


engine = _create_engine_for_url(settings.database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def seed_initial_records(db: Session) -> None:
    if db.query(HerbalRemedyORM).count() == 0:
        herbs = [
            HerbalRemedyORM(
                id="herb-aloe-vera",
                common_name="Aloe vera",
                scientific_name="Aloe barbadensis miller",
                local_names_json=json.dumps({"en": "Aloe vera", "lg": "Kigaji", "nyn": "Rukaka", "ttj": "Rukaka"}),
                availability_region="Wakiso, Kampala & Western Uganda",
                documented_uses_json=json.dumps({
                    "en": "Supportive poultry stress hydration and gut comfort; not a standalone antibiotic replacement.",
                    "lg": "Kuyamba okukkakkanya obunyogo n'okuyonja olubuto; tekidira ddagala ly'omusawo.",
                    "nyn": "Okuyamba okuhumuza enkoko; terikuhindura obujanjabi bw'omushaho.",
                    "ttj": "Kukonyera enkomo kurinda amaizi n'orubuto; tikikwata mwahora gw'omufumu.",
                }),
                safety_warnings_json=json.dumps({
                    "en": "Use diluted leaf gel cleanly; avoid high doses in day-old chicks. Coccidiosis requires clinical anticoccidial verification.",
                }),
                veterinary_guidance_json=json.dumps({
                    "en": "Always isolate bloody-dropping birds and confirm coccidia oocysts with a Veterinary Officer before treatment.",
                }),
                review_status="approved_for_educational_publication",
                target_conditions="Coccidiosis,Coccidiosis Risk,Salmonella,Healthy",
            ),
            HerbalRemedyORM(
                id="herb-neem",
                common_name="Neem leaf",
                scientific_name="Azadirachta indica",
                local_names_json=json.dumps({"en": "Neem", "lg": "Neem", "nyn": "Omunyamazi", "ttj": "Omuti gwa Neem"}),
                availability_region="Fort Portal (Kabarole) & Western Uganda",
                documented_uses_json=json.dumps({
                    "en": "Dried leaf bedding hygiene & perch biosecurity sanitation aid; NOT a viral cure for Newcastle.",
                    "lg": "Ebikoola bikozesebwa mu buyonjo bw'ennyumba n'okugoba obuwuka; tebiwonya Newcastle.",
                    "nyn": "Amababi gakozesibwa omu bunaku bw'enju; tigakiza Newcastle.",
                    "ttj": "Amababi gakozesebwa omu buyonjo bw'enju y'enkoko; tigakiza Newcastle.",
                }),
                safety_warnings_json=json.dumps({
                    "en": "External roost sanitation & vetted low-rate leaf meal only; keep concentrated neem oil off mucous membranes.",
                }),
                veterinary_guidance_json=json.dumps({
                    "en": "Newcastle risk requires immediate flock quarantine, cold-chain vaccination audit, and District Vet inspection.",
                }),
                review_status="approved_for_educational_publication",
                target_conditions="Newcastle Disease,Newcastle Risk,Respiratory Stress Risk",
            ),
            HerbalRemedyORM(
                id="herb-moringa",
                common_name="Moringa",
                scientific_name="Moringa oleifera",
                local_names_json=json.dumps({"en": "Moringa", "lg": "Moringa", "nyn": "Moringa", "ttj": "Moringa"}),
                availability_region="Fort Portal (Kabarole) & Central Uganda",
                documented_uses_json=json.dumps({
                    "en": "Vitamin-rich nutritional green leaf supplement during grower transition & mild respiratory stress recovery.",
                    "lg": "Ekiriisa ekyongera amaanyi n'okugumya enkoko; si ddagala lya bulwadde bw'amaanyi.",
                }),
                safety_warnings_json=json.dumps({
                    "en": "Keep dried leaf powder <= 2% of daily ration to maintain feed palatability and balanced energy.",
                }),
                veterinary_guidance_json=json.dumps({
                    "en": "Pairs with clean drinker hygiene & vet diagnostics when respiratory rales or swelling persist.",
                }),
                review_status="approved_for_educational_publication",
                target_conditions="Salmonella,Newcastle Disease,Healthy",
            ),
        ]
        db.add_all(herbs)

    if db.query(FarmLogORM).count() == 0:
        db.add_all([
            FarmLogORM(
                id="FLOCK-A1",
                farm_id="farm-kawempe-1",
                farm_name="Kawempe Farm",
                house_name="House 1",
                flock_id="FLOCK-A1",
                breed="Kuroiler",
                bird_count=420,
                target_percent=92,
                health_status="Healthy",
                feed_used_kg=48.0,
                mortality_count=0,
                observation="Alert feeding posture; drinkers flushed cleanly.",
                recorded_at="2026-12-17",
            ),
            FarmLogORM(
                id="FLOCK-B2",
                farm_id="farm-kawempe-1",
                farm_name="Kawempe Farm",
                house_name="House 2",
                flock_id="FLOCK-B2",
                breed="Improved local",
                bird_count=280,
                target_percent=88,
                health_status="Healthy",
                feed_used_kg=32.0,
                mortality_count=1,
                observation="Side curtains opened for midday ventilation.",
                recorded_at="2026-12-17",
            ),
        ])

    if db.query(AlertORM).count() == 0:
        db.add_all([
            AlertORM(
                id="alert-1",
                title="Review House 2 ventilation",
                detail="Warm, humid coop reading logged. Verify air flow manually; non-diagnostic prompt only.",
                severity="High",
                category="Environment",
                status="Open",
                source="sensor-baseline",
            ),
            AlertORM(
                id="alert-2",
                title="FLOCK-B2 routine biosecurity check",
                detail="Scheduled litter inspection due for House 2 grower birds.",
                severity="Medium",
                category="Health observation",
                status="Open",
                source="farm-schedule",
            ),
        ])

    if db.query(FarmRecordORM).count() == 0:
        db.add_all([
            FarmRecordORM(
                id="farm-fortportal-1",
                farm_name="Kabarole Rwenzori Poultry Hub",
                district="Fort Portal / Kabarole",
                owner_name="Pilot Lead Cluster",
                farm_type="Layer & Grower Pilot",
                latitude=0.6710,
                longitude=30.2750,
                house_count=3,
            ),
            FarmRecordORM(
                id="farm-kawempe-1",
                farm_name="Kawempe Farm",
                district="Kampala / Kawempe",
                owner_name="Samuel Wasswa",
                farm_type="Layer & Broiler Mixed",
                latitude=0.3691,
                longitude=32.5668,
                house_count=3,
            ),
        ])

    if db.query(WasteListingORM).count() == 0:
        db.add_all([
            WasteListingORM(
                id="WASTE-FORT-01",
                farm_id="farm-fortportal-1",
                farm_name="Kabarole Rwenzori Poultry Hub",
                title="Solar-Cured Poultry Litter Compost (50 kg · Fort Portal)",
                stream_type="fertilizer_compost",
                region="Fort Portal / Kabarole",
                estimated_kg=980.0,
                measured_kg=900.0,
                price_ugx=28000,
                buyer_partner="Kabarole Highland Coffee & Matooke Union",
                status="Available",
            ),
            WasteListingORM(
                id="WASTE-KAMP-01",
                farm_id="farm-kawempe-1",
                farm_name="Kawempe Farm",
                title="Biogas Slurry & Fresh Litter Recovery Batch (Wakiso)",
                stream_type="biogas_slurry",
                region="Kampala & Wakiso",
                estimated_kg=1200.0,
                measured_kg=420.0,
                price_ugx=24000,
                buyer_partner="Wakiso GreenSoil Organics Co-op",
                status="Available",
            ),
        ])

    if db.query(FinancialEvidenceORM).count() == 0:
        payload = "farm-kawempe-1|Green Acre SACCO|78|15800000|consent=True"
        db.add(
            FinancialEvidenceORM(
                id="EV-GENESIS-01",
                farm_id="farm-kawempe-1",
                institution_name="Green Acre SACCO",
                trust_score=78,
                assessed_value_ugx=15800000,
                consent_granted=True,
                prev_hash="GENESIS",
                record_hash=compute_evidence_hash(payload, "GENESIS"),
                evidence_summary="Initial baseline production ledger + house vaccination log hash-linked.",
            )
        )

    db.commit()


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_initial_records(db)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
