export type GeoJsonGeometry = {
  type: "Polygon" | "MultiPolygon" | "Point" | "LineString";
  coordinates: number[] | number[][] | number[][][] | number[][][][];
};

export type Property = {
  id: string;
  name: string;
  municipality: string;
  areaHa: number;
  activities: string[];
  geometry: GeoJsonGeometry;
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
