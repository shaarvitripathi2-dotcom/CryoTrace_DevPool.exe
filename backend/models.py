from datetime import datetime
from typing import Optional

from sqlmodel import Field, SQLModel


class Shipment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    shipment_code: str = Field(index=True, unique=True)
    product_name: str
    origin_city: str
    destination_city: str
    departure_time: datetime
    arrival_time: datetime
    created_at: datetime = Field(default_factory=datetime.utcnow)

    integrity_score: Optional[float] = None
    risk_flag: Optional[str] = None  # "Pass" | "Warning" | "Fail"
    excursion_minutes: Optional[float] = None
    max_temp_recorded: Optional[float] = None
    min_temp_recorded: Optional[float] = None
    confidence_score: Optional[float] = None
    analysis_done: bool = False


class SensorReading(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    shipment_id: int = Field(foreign_key="shipment.id")
    timestamp: datetime
    temperature_celsius: float
    sensor_id: str


class GPSPoint(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    shipment_id: int = Field(foreign_key="shipment.id")
    timestamp: datetime
    latitude: float
    longitude: float
    ambient_temp_celsius: Optional[float] = None


class ReconstructedPoint(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    shipment_id: int = Field(foreign_key="shipment.id")
    timestamp: datetime
    temperature_celsius: float
    source: str  # "sensor" | "interpolated" | "ambient_anchored"
    is_excursion: bool = False
