from __future__ import annotations

import re
from datetime import datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    RootModel,
    field_validator,
    model_validator,
)

GeometryPayload = dict[str, Any]

ALLOWED_GEOMETRY_TYPES = {
    "Polygon",
    "MultiPolygon",
    "Point",
    "MultiPoint",
    "LineString",
    "MultiLineString",
    "GeometryCollection",
}


def validate_geometry_payload(value: GeometryPayload) -> GeometryPayload:
    geometry_type = value.get("type")
    if geometry_type not in ALLOWED_GEOMETRY_TYPES:
        raise ValueError("Unsupported GeoJSON geometry type")
    if geometry_type != "GeometryCollection" and "coordinates" not in value:
        raise ValueError("GeoJSON geometry requires coordinates")
    if geometry_type == "GeometryCollection" and "geometries" not in value:
        raise ValueError("GeometryCollection requires geometries")
    return value


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserRead(ORMModel):
    id: UUID
    name: str
    email: EmailStr
    is_active: bool
    created_at: datetime


class UserList(RootModel[list[UserRead]]):
    pass


class Token(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"


def normalize_phone(value: str) -> str:
    return re.sub(r"\D", "", value)


class ProspectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    phone: str = Field(min_length=10, max_length=128)
    consent: bool

    @field_validator("phone")
    @classmethod
    def check_phone(cls, value: str) -> str:
        digits = normalize_phone(value)
        if not 10 <= len(digits) <= 13:
            raise ValueError("Informe um telefone com DDD.")
        return digits

    @field_validator("consent")
    @classmethod
    def check_consent(cls, value: bool) -> bool:
        if value is not True:
            raise ValueError("Confirme que concorda em receber contato.")
        return value


class ProspectRead(ORMModel):
    id: UUID
    name: str
    email: EmailStr
    phone: str
    consent_at: datetime
    created_at: datetime


class PropertyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    geometry: GeometryPayload
    municipality: str | None = Field(default=None, max_length=120)
    state: str | None = Field(default=None, pattern=r"^[A-Z]{2}$")
    fiscal_module_ha: Decimal | None = Field(default=None, gt=0)
    activities: list[str] = Field(default_factory=list)
    geometry_source: str = Field(default="user_drawing", max_length=80)

    @field_validator("geometry")
    @classmethod
    def check_geometry(cls, value: GeometryPayload) -> GeometryPayload:
        return validate_geometry_payload(value)


class PropertyUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    municipality: str | None = Field(default=None, max_length=120)
    state: str | None = Field(default=None, pattern=r"^[A-Z]{2}$")
    activities: list[str] | None = None
    geometry_source: str | None = Field(default=None, max_length=80)
    validation_status: str | None = Field(default=None, max_length=32)

    @field_validator("name", "activities", "geometry_source", "validation_status")
    @classmethod
    def reject_null(cls, value: Any) -> Any:
        if value is None:
            raise ValueError("Field cannot be null")
        return value


class PropertyGeometryUpdate(BaseModel):
    geometry: GeometryPayload

    @field_validator("geometry")
    @classmethod
    def check_geometry(cls, value: GeometryPayload) -> GeometryPayload:
        validated = validate_geometry_payload(value)
        if validated.get("type") != "Polygon":
            raise ValueError("Geometry must be a Polygon")
        return validated


class PropertyImportRequest(BaseModel):
    geojson: dict[str, Any] | None = None
    kml: str | None = None
    name: str | None = Field(default=None, min_length=1, max_length=160)
    geometry_source: str = Field(default="geojson_import", max_length=80)

    @model_validator(mode="after")
    def check_one_source(self) -> PropertyImportRequest:
        if (self.geojson is None) == (self.kml is None):
            raise ValueError("Exactly one of geojson or kml must be provided")
        return self


class TerritoryElementRead(ORMModel):
    id: UUID
    property_id: UUID
    source_id: UUID | None
    category: str
    name: str | None
    geometry: GeometryPayload
    attributes: dict[str, Any]
    confidence: Decimal | None
    detection_method: str | None
    observed_at: datetime | None
    validation_status: str
    created_at: datetime
    validated_by: UUID | None = None
    validated_at: datetime | None = None


class PropertyRead(ORMModel):
    id: UUID
    owner_id: UUID
    name: str
    geometry: GeometryPayload
    area_ha: Decimal
    perimeter_m: Decimal
    municipality: str | None
    state: str | None
    fiscal_module_ha: Decimal | None
    size_class: str | None
    activities: list[str]
    geometry_source: str
    validation_status: str
    created_at: datetime
    element_count: int = 0
    inferences: list[TerritoryElementRead] = Field(default_factory=list)


class PropertyList(RootModel[list[PropertyRead]]):
    pass


class TerrainSourceRead(BaseModel):
    name: str
    url: str
    license: str
    fetched_at: datetime
    method: str


class TerrainTopographyRead(BaseModel):
    samples: list[dict[str, Any]]
    sample_count: int | None = None
    min_elevation_m: float
    max_elevation_m: float
    mean_elevation_m: float
    relief_m: float
    method: str
    validation_status: str


class TerrainSnapshotRead(BaseModel):
    property_id: UUID
    status: Literal["ok", "partial", "unavailable"]
    stale: bool
    generated_at: datetime
    sources: list[TerrainSourceRead]
    topography: TerrainTopographyRead | None
    vegetation: dict[str, Any]
    water: dict[str, Any]
    buildings: dict[str, Any] = Field(default_factory=dict)
    limitations: list[str]
    sentinel: dict[str, Any] | None = None


class TerritoryElementCreate(BaseModel):
    category: str = Field(min_length=1, max_length=64)
    name: str | None = Field(default=None, max_length=120)
    geometry: GeometryPayload
    attributes: dict[str, Any] = Field(default_factory=dict)
    source_id: UUID | None = None
    confidence: float | None = Field(default=None, ge=0, le=1)
    detection_method: str | None = Field(default=None, max_length=80)
    observed_at: datetime | None = None

    @field_validator("geometry")
    @classmethod
    def check_geometry(cls, value: GeometryPayload) -> GeometryPayload:
        return validate_geometry_payload(value)


class TerritoryElementUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, max_length=120)
    geometry: GeometryPayload | None = None
    attributes: dict[str, Any] | None = None
    source_id: UUID | None = None
    confidence: float | None = Field(default=None, ge=0, le=1)
    detection_method: str | None = Field(default=None, max_length=80)
    observed_at: datetime | None = None

    @field_validator("geometry")
    @classmethod
    def check_geometry(
        cls, value: GeometryPayload | None
    ) -> GeometryPayload | None:
        if value is None:
            return None
        return validate_geometry_payload(value)


class ElementValidationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["confirmed", "corrected", "rejected"]
    geometry: GeometryPayload | None = None
    name: str | None = Field(default=None, max_length=120)
    category: str | None = Field(default=None, max_length=64)
    attributes: dict[str, Any] | None = None

    @field_validator("geometry")
    @classmethod
    def check_geometry(
        cls, value: GeometryPayload | None
    ) -> GeometryPayload | None:
        if value is None:
            return None
        return validate_geometry_payload(value)


class SpectralBandInput(BaseModel):
    name: str = Field(min_length=1, max_length=10)
    values: list[float] = Field(min_length=1)


class SpectralIndicesInput(BaseModel):
    red: SpectralBandInput
    nir: SpectralBandInput
    green: SpectralBandInput | None = None
    cloud_mask: list[bool] | None = None


class SpectralIndexOutput(BaseModel):
    code: str
    value: float | None
    unit: str = "ratio"
    method: str
    pixel_count: int
    valid_pixel_count: int


class SpectralIndicesOutput(BaseModel):
    indices: list[SpectralIndexOutput]
    computed_at: datetime


class TerritoryElementList(RootModel[list[TerritoryElementRead]]):
    pass


class ProcessResult(BaseModel):
    created: int
    updated: int
    skipped: int
    suggestions: list[TerritoryElementRead] = Field(default_factory=list)


class PaddockSplitCreate(BaseModel):
    source_element_id: UUID | None = None
    split_line: GeometryPayload
    names: list[str] = Field(default_factory=list)
    category: str = Field(default="paddock", min_length=1, max_length=64)

    @field_validator("split_line")
    @classmethod
    def check_split_line(cls, value: GeometryPayload) -> GeometryPayload:
        validated = validate_geometry_payload(value)
        if validated.get("type") != "LineString":
            raise ValueError("split_line must be a LineString")
        return validated


class IndicatorCreate(BaseModel):
    element_id: UUID | None = None
    source_id: UUID | None = None
    code: str = Field(min_length=1, max_length=64)
    value: float
    unit: str = Field(min_length=1, max_length=16)
    period_start: datetime | None = None
    period_end: datetime | None = None
    method: str | None = Field(default=None, max_length=120)

    @model_validator(mode="after")
    def check_period(self) -> IndicatorCreate:
        if (
            self.period_start is not None
            and self.period_end is not None
            and self.period_end < self.period_start
        ):
            raise ValueError("period_end must be greater than or equal to period_start")
        return self


class IndicatorRead(ORMModel):
    id: UUID
    property_id: UUID
    element_id: UUID | None
    source_id: UUID | None
    code: str
    value: float
    unit: str
    period_start: datetime | None
    period_end: datetime | None
    method: str | None
    computed_at: datetime
    validation_status: str
    created_at: datetime


class IndicatorList(RootModel[list[IndicatorRead]]):
    pass


class InternalIndicatorRecord(IndicatorCreate):
    property_id: UUID
    source_id: UUID
    observed_at: datetime

    @field_validator("observed_at", mode="before")
    @classmethod
    def normalize_observed_at(cls, value: object) -> object:
        if isinstance(value, str) and value.endswith("Z"):
            return value[:-1] + "+00:00"
        return value


class InternalIndicatorBatch(BaseModel):
    records: list[InternalIndicatorRecord]


class InternalIndicatorResult(BaseModel):
    created: int
    updated: int


class AlertCreate(BaseModel):
    element_id: UUID | None = None
    kind: str = Field(min_length=1, max_length=64)
    severity: Literal["info", "warning", "critical"]
    title: str = Field(min_length=1, max_length=160)
    description: str = Field(min_length=1, max_length=2000)
    evidence: dict[str, Any] = Field(default_factory=dict)
    confidence: float | None = Field(default=None, ge=0, le=1)
    observed_at: datetime | None = None
    recommended_action: str | None = Field(default=None, max_length=2000)


class AlertRead(ORMModel):
    id: UUID
    property_id: UUID
    element_id: UUID | None
    kind: str
    severity: str
    title: str
    description: str
    evidence: dict[str, Any]
    confidence: Decimal | None
    observed_at: datetime | None
    status: str
    recommended_action: str | None
    validation_status: str
    created_at: datetime


class AlertList(RootModel[list[AlertRead]]):
    pass


class AlertRuleRead(BaseModel):
    kind: str
    severity: str
    title: str
    description_template: str
    recommended_action: str
    ndvi_drop_threshold: float | None = None
    ndvi_min_value: float | None = None
    precipitation_max_mm: float | None = None
    precipitation_accumulated_mm: float | None = None
    precipitation_days: int = 7
    temperature_min_c: float | None = None
    temperature_max_c: float | None = None
    consecutive_days: int = 1


class AlertRuleList(RootModel[list[AlertRuleRead]]):
    pass


class AlertEvaluateRequest(BaseModel):
    property_id: UUID
    rule_kinds: list[str] | None = None


# --- Climate / Weather ---
class ClimateObservationRead(BaseModel):
    source: str
    observed_at: datetime
    latitude: float
    longitude: float
    temperature_c: float | None = None
    precipitation_mm: float | None = None
    humidity_percent: float | None = None
    wind_speed_ms: float | None = None
    wind_direction_deg: float | None = None
    solar_radiation_wm2: float | None = None


class ClimateObservationList(RootModel[list[ClimateObservationRead]]):
    pass


class ClimateFetchRequest(BaseModel):
    property_id: UUID
    start_date: datetime
    end_date: datetime
    sources: list[str] | None = None  # "inmet", "nasa_power"


class WeatherForecastDay(BaseModel):
    date: str
    temperature_max_c: float | None = None
    temperature_min_c: float | None = None
    precipitation_mm: float | None = None
    wind_speed_max_ms: float | None = None


class WeatherForecastResponse(BaseModel):
    available: bool
    source: str
    method: str | None = None
    generated_at: datetime
    reason: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    days: list[WeatherForecastDay] = []
    disclaimer: str


class DashboardSummary(BaseModel):
    owner_id: UUID
    generated_at: datetime
    properties_count: int
    total_area_ha: float
    total_elements_count: int
    open_alerts_count: int
    latest_ndvi: float | None = None
    latest_ndvi_at: datetime | None = None
    simulated: bool = False
    data_sources: list[str] = []
    disclaimer: str


# --- NDVI Time Series ---
class NdviTimeSeriesPoint(BaseModel):
    date: datetime
    value: float | None
    element_id: UUID | None = None
    cloud_cover_percent: float | None = None


class NdviTimeSeriesResponse(BaseModel):
    property_id: UUID
    element_id: UUID | None
    code: str = "NDVI"
    unit: str = "ratio"
    method: str
    data_points: list[NdviTimeSeriesPoint]
    ndwi_points: list[NdviTimeSeriesPoint] = []
    start_date: datetime
    end_date: datetime
    data_quality: str
    interpolation_used: bool = False


class NdviTimeSeriesRequest(BaseModel):
    property_id: UUID
    element_id: UUID | None = None
    start_date: datetime
    end_date: datetime
    interpolation: bool = True
    max_cloud_cover: float | None = 20.0
    include_ndwi: bool = False


# --- Sentinel-2 Ingestion ---
class SentinelIngestRequest(BaseModel):
    start_date: datetime
    end_date: datetime
    max_cloud_cover: float | None = 20.0


class SentinelIngestResponse(BaseModel):
    scene_id: str
    datetime: str
    cloud_cover: float
    band_paths: dict[str, str]
    message: str
    clipped: bool = False
    errors: dict[str, str] = {}


class SentinelSceneRead(BaseModel):
    id: str
    datetime: str
    cloud_cover: float
    geometry: dict[str, Any]
    available_bands: list[str]


class SentinelSceneList(RootModel[list[SentinelSceneRead]]):
    pass


class SentinelSearchRequest(BaseModel):
    start_date: datetime
    end_date: datetime
    max_cloud_cover: float | None = 20.0
    limit: int = 10


# --- Land Cover Classification ---
class LandCoverClassRead(BaseModel):
    code: int
    name: str
    color: str
    description: str


class LandCoverClassList(RootModel[list[LandCoverClassRead]]):
    pass


class LandCoverClassifyRequest(BaseModel):
    property_id: UUID
    element_id: UUID | None = None
    start_date: datetime
    end_date: datetime
    max_cloud_cover: float | None = 20.0


class LandCoverClassifyResponse(BaseModel):
    classification_map: list[list[int]]
    class_areas: dict[int, dict[str, Any]]
    total_pixels: int
    metadata: dict[str, Any]


class LandCoverTrainRequest(BaseModel):
    X_train: list[list[float]]
    y_train: list[int]
    X_val: list[list[float]] | None = None
    y_val: list[int] | None = None


class LandCoverTrainResponse(BaseModel):
    accuracy: float | None = None
    classification_report: dict[str, Any] | None = None


# --- CAR Audit ---
class CarAuditRequest(BaseModel):
    car_geometry: dict[str, Any] | None = None
    car_app_geometry: dict[str, Any] | None = None
    car_rl_geometry: dict[str, Any] | None = None
    declared_rl_percentage: float | None = None
    car_number: str | None = None


class CarAuditDivergence(BaseModel):
    type: str
    status: str
    title: str
    description: str
    declared_value: float | str | None = None
    observed_value: float | str | None = None
    difference_pct: float | None = None
    geometry: dict[str, Any] | None = None
    evidence: dict[str, Any] = {}
    confidence: float
    detected_at: datetime
    data_sources: list[str] = []


class CarAuditReport(BaseModel):
    property_id: UUID
    property_name: str
    car_number: str | None = None
    generated_at: datetime
    overall_status: str
    total_divergences: int
    divergences: list[CarAuditDivergence]
    summary: dict[str, Any]
    methodology: str
    data_sources: list[str]
    disclaimer: str


# --- Crop Prediction ---
class CropPredictionFeatureImportance(BaseModel):
    feature: str
    importance: float


class CropPredictionRiskFactor(BaseModel):
    factor: str
    severity: str
    description: str


class CropPredictionResult(BaseModel):
    element_id: UUID
    predicted_yield_kg_ha: float
    yield_confidence_interval: tuple[float, float]
    yield_percentile_5: float
    yield_percentile_95: float
    probability_below_average: float
    feature_importance: dict[str, float]
    risk_factors: list[dict[str, Any]]
    model_version: str
    predicted_at: datetime
    explanation: str


class CropPredictionListResponse(BaseModel):
    predictions: list[dict[str, Any]]
    model_version: str
    generated_at: datetime


# --- Credit Risk (AGD-076) ---
class CreditRiskFactor(BaseModel):
    category: str
    code: str
    severity: str
    title: str
    description: str
    weight: float
    origin: str
    observed_at: datetime | None = None
    method: str
    confidence: float
    validation_status: str = "pending"


class CreditRiskReport(BaseModel):
    property_id: UUID
    property_name: str
    generated_at: datetime
    score: float
    level: str
    confidence: float
    simulated: bool
    climate_score: float
    legal_score: float
    factors: list[CreditRiskFactor]
    data_sources: list[str]
    data_gaps: list[str]
    methodology: str
    disclaimer: str


# --- RAG (AGD-077) ---
class RagQueryRequest(BaseModel):
    query: str = Field(..., min_length=3, max_length=1000)
    property_id: UUID | None = None
    top_k: int = Field(default=4, ge=1, le=10)
    category: str | None = None


class RagCitation(BaseModel):
    document_id: str
    title: str
    source: str
    section: str
    url: str | None = None
    observed_at: datetime | None = None
    excerpt: str
    score: float


class RagQueryResponse(BaseModel):
    query: str
    answer: str
    citations: list[RagCitation]
    context: dict[str, Any] = {}
    confidence: float
    generated_at: datetime
    method: str
    validation_status: str = "pending"
    disclaimer: str


class RagDocumentRead(BaseModel):
    id: str
    title: str
    source: str
    section: str
    category: str
    url: str | None = None
    observed_at: datetime | None = None
    license: str
    keywords: list[str] = []
    simulated: bool = False


# --- Sentinel-2 Process and Save ---
class SentinelProcessRequest(BaseModel):
    start_date: datetime | None = None
    end_date: datetime | None = None
    max_cloud_cover: float | None = Field(default=None, ge=0, le=100)


class SentinelProcessResponse(BaseModel):
    scene_id: str
    datetime: str
    cloud_cover: float
    elements_created: list[dict]
    indicators_created: list[dict]
    disclaimer: str
