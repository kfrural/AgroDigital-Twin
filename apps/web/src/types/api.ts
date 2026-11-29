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
    created_at: string;
  }[];
};

export type PropertyFilters = {
  name?: string;
  municipality?: string;
  state?: string;
  size_class?: string;
};
