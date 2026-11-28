import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { apiGet } from "@/lib/api";
import type { Property } from "@/types/api";

export type PropertyFilters = {
  name?: string;
  municipality?: string;
  state?: string;
  size_class?: string;
  limit?: number;
  offset?: number;
};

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
  fiscal_module_ha: z.union([z.coerce.number(), z.null()]),
  size_class: z.string().nullable(),
  activities: z.array(z.string()),
  geometry_source: z.string(),
  validation_status: z.string(),
  created_at: z.string(),
  inferences: z.array(z.unknown()).default([])
});

export function parseProperty(value: unknown): Property {
  return propertySchema.parse(value) as unknown as Property;
}

export function useProperties(filters: PropertyFilters = {}) {
  return useQuery<Property[]>({
    queryKey: ["properties", filters],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined) {
          searchParams.set(key, String(value));
        }
      }
      const query = searchParams.toString();
      const data = await apiGet<unknown>(
        query ? `/properties?${query}` : "/properties"
      );
      return z.array(propertySchema).parse(data) as unknown as Property[];
    }
  });
}
