import { z } from "zod";

const polygonSchema = z.object({
  type: z.literal("Polygon"),
  coordinates: z.array(z.array(z.array(z.number())))
});

const multiPolygonSchema = z.object({
  type: z.literal("MultiPolygon"),
  coordinates: z.array(z.array(z.array(z.array(z.number()))))
});

const pointSchema = z.object({
  type: z.literal("Point"),
  coordinates: z.array(z.number())
});

const lineStringSchema = z.object({
  type: z.literal("LineString"),
  coordinates: z.array(z.array(z.number()))
});

const geometrySchema = z.discriminatedUnion("type", [
  polygonSchema,
  multiPolygonSchema,
  pointSchema,
  lineStringSchema
]);

const inferenceSchema = z.object({
  id: z.string(),
  property_id: z.string(),
  source_id: z.string().nullable(),
  category: z.string(),
  name: z.string().nullable(),
  geometry: geometrySchema,
  attributes: z.record(z.unknown()),
  confidence: z.union([z.null(), z.coerce.number().min(0).max(1)]),
  detection_method: z.string().nullable(),
  observed_at: z.string().nullable(),
  validation_status: z.string(),
  validated_by: z.string().nullable().optional(),
  validated_at: z.string().nullable().optional(),
  created_at: z.string()
});

export const propertySchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  name: z.string(),
  geometry: geometrySchema,
  area_ha: z.coerce.number(),
  perimeter_m: z.coerce.number(),
  municipality: z.string().nullable(),
  state: z.string().nullable(),
  fiscal_module_ha: z.union([z.null(), z.coerce.number()]),
  size_class: z.string().nullable(),
  activities: z.array(z.string()),
  geometry_source: z.string(),
  validation_status: z.string(),
  created_at: z.string(),
  inferences: z.array(inferenceSchema).default([])
});

export const propertyListSchema = z.array(propertySchema);

const nullableConfidenceSchema = z.union([
  z.null(),
  z.coerce.number().min(0).max(1)
]);

export const territoryElementSchema = z.object({
  id: z.string(),
  property_id: z.string(),
  source_id: z.string().nullable(),
  category: z.string(),
  name: z.string().nullable(),
  geometry: geometrySchema,
  attributes: z.record(z.unknown()),
  confidence: nullableConfidenceSchema,
  detection_method: z.string().nullable(),
  observed_at: z.string().nullable(),
  validation_status: z.string(),
  validated_by: z.string().nullable().optional(),
  validated_at: z.string().nullable().optional(),
  created_at: z.string()
});

export const territoryElementListSchema = z.array(territoryElementSchema);

export const territoryElementValidationSchema = z.object({
  status: z.enum(["confirmed", "corrected", "rejected"]),
  geometry: geometrySchema.optional(),
  name: z.string().nullable().optional(),
  category: z.string().optional(),
  attributes: z.record(z.unknown()).optional()
});

export const indicatorSchema = z.object({
  id: z.string(),
  property_id: z.string(),
  element_id: z.string().nullable(),
  source_id: z.string().nullable(),
  code: z.string(),
  value: z.coerce.number(),
  unit: z.string(),
  period_start: z.string().nullable(),
  period_end: z.string().nullable(),
  method: z.string().nullable(),
  computed_at: z.string(),
  validation_status: z.string(),
  created_at: z.string()
});

export const indicatorListSchema = z.array(indicatorSchema);

export const spectralIndexOutputSchema = z.object({
  code: z.string(),
  value: z.union([z.null(), z.coerce.number()]),
  unit: z.string(),
  method: z.string(),
  pixel_count: z.coerce.number(),
  valid_pixel_count: z.coerce.number(),
  computed_at: z.string().optional()
});

export const spectralIndexListSchema = z.array(spectralIndexOutputSchema);

export const alertSchema = z.object({
  id: z.string(),
  property_id: z.string(),
  element_id: z.string().nullable(),
  kind: z.string(),
  severity: z.string(),
  title: z.string(),
  description: z.string(),
  evidence: z.record(z.unknown()),
  confidence: nullableConfidenceSchema,
  observed_at: z.string().nullable(),
  status: z.string(),
  recommended_action: z.string().nullable(),
  validation_status: z.string(),
  created_at: z.string()
});

export const alertListSchema = z.array(alertSchema);

const terrainSampleSchema = z.object({
  longitude: z.coerce.number(),
  latitude: z.coerce.number(),
  elevation_m: z.coerce.number()
});

const terrainSourceSchema = z.object({
  name: z.string(),
  url: z.string(),
  license: z.string(),
  fetched_at: z.string(),
  method: z.string()
});

const terrainTopographySchema = z.object({
  samples: z.array(terrainSampleSchema),
  min_elevation_m: z.coerce.number(),
  max_elevation_m: z.coerce.number(),
  mean_elevation_m: z.coerce.number(),
  relief_m: z.coerce.number(),
  method: z.string(),
  validation_status: z.string()
});

const geoJsonFeatureSchema = z.object({
  type: z.literal("Feature"),
  id: z.union([z.string(), z.number()]).optional(),
  properties: z.record(z.unknown()),
  geometry: z.union([geometrySchema, z.null()])
});

const geoJsonFeatureCollectionSchema = z.object({
  type: z.literal("FeatureCollection"),
  features: z.array(geoJsonFeatureSchema)
});

export const terrainSnapshotSchema = z.object({
  property_id: z.string(),
  status: z.enum(["ok", "partial", "unavailable"]),
  stale: z.boolean(),
  generated_at: z.string(),
  sources: z.array(terrainSourceSchema),
  topography: z.union([terrainTopographySchema, z.null()]),
  vegetation: geoJsonFeatureCollectionSchema,
  water: geoJsonFeatureCollectionSchema,
  limitations: z.array(z.string())
});
