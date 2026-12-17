from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class FlockCreatePayload(BaseModel):
    id: str | None = None
    farm_id: str = "farm-fortportal-1"
    farm_name: str = "Kabarole Rwenzori Poultry Hub"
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
    district: str = "Fort Portal / Kabarole"
    latitude: float = 0.6710
    longitude: float = 30.2750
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


class WasteListingCreatePayload(BaseModel):
    id: str | None = None
    farm_id: str = "farm-fortportal-1"
    farm_name: str = "Kabarole Rwenzori Poultry Hub"
    title: str
    stream_type: Literal["fertilizer_compost", "biogas_slurry", "upcycled_byproduct"] = "fertilizer_compost"
    region: str = "Fort Portal / Kabarole"
    estimated_kg: float = Field(default=0.0, ge=0.0)
    measured_kg: float = Field(ge=1.0)
    price_ugx: int = Field(default=25000, ge=0)
    buyer_partner: str = ""
    status: str = "Available"
