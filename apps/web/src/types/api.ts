export type GeoJsonGeometry =
  | { type: "Polygon"; coordinates: number[][][] }
  | { type: "MultiPolygon"; coordinates: number[][][][] }
  | { type: "Point"; coordinates: number[] }
  | { type: "LineString"; coordinates: number[][] };

export type Property = {
  id: string;
  owner_id: string;
  name: string;
  geometry: GeoJsonGeometry;
  area_ha: number;
  perimeter_m: number;
  municipality: string | null;
  state: string | null;
  fiscal_module_ha: number | null;
  size_class: string | null;
  activities: string[];
  geometry_source: string;
  validation_status: string;
  element_count?: number;
  created_at: string;
  inferences: {
    id: string;
    property_id: string;
    source_id: string | null;
    category: string;
    name: string | null;
    geometry: GeoJsonGeometry;
    attributes: Record<string, unknown>;
    confidence: number | null;
    detection_method: string | null;
    observed_at: string | null;
    validation_status: string;
    validated_by?: string | null;
    validated_at?: string | null;
    created_at: string;
  }[];
};

export type PropertyFilters = {
  name?: string;
  municipality?: string;
  state?: string;
  size_class?: string;
};

export type TerritoryElement = {
  id: string;
  property_id: string;
  source_id: string | null;
  category: string;
  name: string | null;
  geometry: GeoJsonGeometry;
  attributes: Record<string, unknown>;
  confidence: number | null;
  detection_method: string | null;
  observed_at: string | null;
  validation_status: string;
  validated_by?: string | null;
  validated_at?: string | null;
  created_by?: string | null;
  created_at: string;
};

export type TerritoryElementCreatePayload = {
  category: string;
  name?: string | null;
  geometry: GeoJsonGeometry;
  attributes?: Record<string, unknown>;
  source_id?: string | null;
  confidence?: number | null;
  detection_method?: string | null;
  observed_at?: string | null;
};

export type TerritoryElementUpdatePayload = Partial<
  Omit<TerritoryElementCreatePayload, "category">
>;

export type TerritoryElementValidationPayload = {
  status: "confirmed" | "corrected" | "rejected";
  geometry?: GeoJsonGeometry;
  name?: string | null;
  category?: string;
  attributes?: Record<string, unknown>;
};

export type Indicator = {
  id: string;
  property_id: string;
  element_id: string | null;
  source_id: string | null;
  code: string;
  value: number;
  unit: string;
  period_start: string | null;
  period_end: string | null;
  method: string | null;
  computed_at: string;
  validation_status: string;
  created_at: string;
};

export type Alert = {
  id: string;
  property_id: string;
  element_id: string | null;
  kind: string;
  severity: string;
  title: string;
  description: string;
  evidence: Record<string, unknown>;
  confidence: number | null;
  observed_at: string | null;
  status: string;
  recommended_action: string | null;
  validation_status: string;
  created_at: string;
};

export type SpectralIndexOutput = {
  code: string;
  value: number | null;
  unit: string;
  method: string;
  pixel_count: number;
  valid_pixel_count: number;
  computed_at?: string;
};

export type GeoJsonFeature = {
  type: "Feature";
  id?: string | number;
  properties: Record<string, unknown>;
  geometry: GeoJsonGeometry | null;
};

export type GeoJsonFeatureCollection = {
  type: "FeatureCollection";
  features: GeoJsonFeature[];
};

export type TerrainSource = {
  name: string;
  url: string;
  license: string;
  fetched_at: string;
  method: string;
};

export type TerrainSample = {
  longitude: number;
  latitude: number;
  elevation_m: number;
};

export type TerrainTopography = {
  samples: TerrainSample[];
  sample_count?: number;
  min_elevation_m: number;
  max_elevation_m: number;
  mean_elevation_m: number;
  relief_m: number;
  method: string;
  validation_status: string;
};

export type TerrainStatus = "ok" | "partial" | "unavailable";

export type TerrainIndicatorSummary = {
  value: number;
  unit: string;
  computed_at: string;
  method: string | null;
  validation_status: string;
};

export type TerrainSentinelSummary = {
  available: boolean;
  ndvi?: TerrainIndicatorSummary;
  ndwi?: TerrainIndicatorSummary;
};

export type TerrainSnapshot = {
  property_id: string;
  status: TerrainStatus;
  stale: boolean;
  generated_at: string;
  sources: TerrainSource[];
  topography: TerrainTopography | null;
  vegetation: GeoJsonFeatureCollection;
  water: GeoJsonFeatureCollection;
  limitations: string[];
  sentinel?: TerrainSentinelSummary | null;
};

export type NdviTimeSeriesPoint = {
  date: string;
  value: number | null;
  element_id: string | null;
  cloud_cover_percent: number | null;
};

export type NdviTimeSeries = {
  property_id: string;
  element_id: string | null;
  code: string;
  unit: string;
  method: string;
  data_points: NdviTimeSeriesPoint[];
  ndwi_points?: NdviTimeSeriesPoint[];
  start_date: string;
  end_date: string;
  data_quality: "good" | "partial" | "poor" | string;
  interpolation_used: boolean;
};

export type WeatherForecastDay = {
  date: string;
  temperature_max_c: number | null;
  temperature_min_c: number | null;
  precipitation_mm: number | null;
  wind_speed_max_ms: number | null;
};

export type WeatherForecast = {
  available: boolean;
  source: string;
  method: string | null;
  generated_at: string;
  reason: string | null;
  latitude: number | null;
  longitude: number | null;
  days: WeatherForecastDay[];
  disclaimer: string;
};

export type DashboardSummary = {
  owner_id: string;
  generated_at: string;
  properties_count: number;
  total_area_ha: number;
  total_elements_count: number;
  open_alerts_count: number;
  latest_ndvi: number | null;
  latest_ndvi_at: string | null;
  simulated: boolean;
  data_sources: string[];
  disclaimer: string;
};

export type CreditRiskFactor = {
  category: string;
  code: string;
  severity: string;
  title: string;
  description: string;
  weight: number;
  origin: string;
  observed_at: string | null;
  method: string;
  confidence: number;
  validation_status: string;
};

export type CreditRiskReport = {
  property_id: string;
  property_name: string;
  generated_at: string;
  score: number;
  level: string;
  confidence: number;
  simulated: boolean;
  climate_score: number;
  legal_score: number;
  factors: CreditRiskFactor[];
  data_sources: string[];
  data_gaps: string[];
  methodology: string;
  disclaimer: string;
};

export type RagCitation = {
  document_id: string;
  title: string;
  source: string;
  section: string;
  url: string | null;
  observed_at: string | null;
  excerpt: string;
  score: number;
};

export type RagQueryResponse = {
  query: string;
  answer: string;
  citations: RagCitation[];
  context: Record<string, unknown>;
  confidence: number;
  generated_at: string;
  method: string;
  validation_status: string;
  disclaimer: string;
};

export type RagDocument = {
  id: string;
  title: string;
  source: string;
  section: string;
  category: string;
  url: string | null;
  observed_at: string | null;
  license: string;
  keywords: string[];
  simulated: boolean;
};

export type CarAuditDivergence = {
  type: string;
  status: string;
  title: string;
  description: string;
  declared_value: number | string | null;
  observed_value: number | string | null;
  difference_pct: number | null;
  geometry: GeoJsonGeometry | null;
  evidence: Record<string, unknown>;
  confidence: number;
  detected_at: string;
  data_sources: string[];
};

export type CropPrediction = {
  element_id: string;
  predicted_yield_kg_ha: number;
  yield_confidence_interval: number[];
  yield_percentile_5: number;
  yield_percentile_95: number;
  probability_below_average: number;
  feature_importance: Record<string, number>;
  risk_factors: Array<{ factor: string; severity: string; description: string }>;
  model_version: string;
  predicted_at: string;
  explanation: string;
  residual_std: number;
  disclaimer: string;
};

export type CropModelInfo = {
  available: boolean;
  model_type: string;
  version: string | null;
  trained_at: string | null;
  metrics: Record<string, number> | null;
  residual_std: number | null;
  data_origin: string | null;
  disclaimer: string;
  limitations: string[];
};

export type CarAuditReport = {
  property_id: string;
  property_name: string;
  car_number: string | null;
  generated_at: string;
  overall_status: string;
  total_divergences: number;
  divergences: CarAuditDivergence[];
  summary: Record<string, unknown>;
  methodology: string;
  data_sources: string[];
  disclaimer: string;
};
