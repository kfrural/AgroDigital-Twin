import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { apiGet } from "@/lib/api";
import type { Property } from "@/types/api";

const geometrySchema = z.object({
  type: z.enum(["Polygon", "MultiPolygon", "Point", "LineString"]),
  coordinates: z.array(z.unknown())
});

const propertySchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  name: z.string(),
  geometry: geometrySchema,
  area_ha: z.coerce.number(),
  perimeter_m: z.coerce.number(),
  municipality: z.string().nullable(),
  state: z.string().nullable(),
  fiscal_module_ha: z.coerce.number().nullable(),
  size_class: z.string().nullable(),
  activities: z.array(z.string()),
  geometry_source: z.string(),
  validation_status: z.string(),
  created_at: z.string(),
  inferences: z.array(z.unknown()).default([])
});

const propertiesSchema = z.array(propertySchema);

export function useProperties() {
  return useQuery<Property[]>({
    queryKey: ["properties"],
    queryFn: async () => {
      const data = await apiGet<unknown>("/properties");
      return propertiesSchema.parse(data) as unknown as Property[];
    }
  });
}
