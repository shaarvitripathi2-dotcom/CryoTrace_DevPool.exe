from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


# ─────────────────────────────────────────
# Shipment Schemas
# ─────────────────────────────────────────

class SensorReadingResponse(BaseModel):
    timestamp: datetime
    temperature_celsius: float
    sensor_id: str

    class Config:
        from_attributes = True


class GPSPointResponse(BaseModel):
    timestamp: datetime
    latitude: float
    longitude: float
    ambient_temp_celsius: Optional[float] = None

    class Config:
        from_attributes = True


class ReconstructedPointResponse(BaseModel):
    timestamp: datetime
    temperature_celsius: float
    source: str
    is_excursion: bool

    class Config:
        from_attributes = True


class ScoreBreakdownResponse(BaseModel):
    base_score: float
    excursion_penalty: float
    q10_penalty: float
    confidence_bonus: float
    final_score: float


class ExcursionSummaryResponse(BaseModel):
    total_excursion_minutes: float
    max_temp_recorded: float
    min_temp_recorded: float
    num_gaps_reconstructed: int
    largest_gap_minutes: float
    confidence_score: float
    score_breakdown: ScoreBreakdownResponse


class ShipmentSummaryResponse(BaseModel):
    shipment_code: str
    product_name: str
    origin_city: str
    destination_city: str
    departure_time: datetime
    arrival_time: datetime
    integrity_score: Optional[float] = None
    risk_flag: Optional[str] = None
    excursion_minutes: Optional[float] = None
    confidence_score: Optional[float] = None
    analysis_done: bool
    created_at: datetime

    class Config:
        from_attributes = True


class ShipmentDetailResponse(ShipmentSummaryResponse):
    sensor_readings: List[SensorReadingResponse] = []
    gps_points: List[GPSPointResponse] = []
    reconstructed_points: List[ReconstructedPointResponse] = []
    excursion_summary: Optional[ExcursionSummaryResponse] = None
    insufficient_data: bool = False
    warning: Optional[str] = None


# ─────────────────────────────────────────
# Vaccine Safety Score Schemas
# ─────────────────────────────────────────

class TempDataPoint(BaseModel):
    timestamp: str
    inside_temp: float
    outside_temp: float


class SafetyScoreRequest(BaseModel):
    timeSeriesData: List[TempDataPoint]
    safe_temp_min: float
    safe_temp_max: float
    idle_time: float
    insulation_quality: str  # "high" | "medium" | "low"


class SafetyScoreResponse(BaseModel):
    score: float
    status: str
    damage: float
    time_outside: int
    max_temp: Optional[float]