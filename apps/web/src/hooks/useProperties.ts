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
  name: z.string(),
  municipality: z.string(),
  areaHa: z.number(),
  activities: z.array(z.string()),
  geometry: geometrySchema
});

const propertiesSchema = z.array(propertySchema);

export function useProperties() {
  return useQuery<Property[]>({
    queryKey: ["properties"],
    queryFn: async () => {
      const data = await apiGet<unknown>("/properties");
      return propertiesSchema.parse(data) as Property[];
    }
  });
}
