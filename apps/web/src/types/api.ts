export type GeoJsonGeometry = {
  type: "Polygon" | "MultiPolygon" | "Point" | "LineString";
  coordinates: number[] | number[][] | number[][][] | number[][][][];
};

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
  inferences: TerritoryElement[];
};

export type TerritoryElement = {
  id: string;
  propertyId: string;
  type: "vegetation" | "water" | "infrastructure" | "agriculture" | "livestock";
  name: string;
  geometry: GeoJsonGeometry;
  confidence?: number;
  status: "detected" | "confirmed" | "corrected" | "rejected";
};

export type Indicator = {
  id: string;
  propertyId: string;
  type: "ndvi" | "rainfall" | "temperature" | "water_balance";
  value: number;
  unit: string;
  observedAt: string;
};

export type Alert = {
  id: string;
  propertyId: string;
  severity: "low" | "medium" | "high";
  title: string;
  description: string;
  observedAt: string;
  status: "open" | "resolved";
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: "producer" | "technician" | "admin";
};
