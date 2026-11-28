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
