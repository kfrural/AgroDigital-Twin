import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { propertyListSchema, propertySchema } from "@/lib/schemas";
import type { Property, PropertyFilters } from "@/types/api";

export type { PropertyFilters } from "@/types/api";

export function parseProperty(value: unknown): Property {
  return propertySchema.parse(value);
}

export function useProperties(filters: PropertyFilters = {}) {
  const query = useQuery<Property[]>({
    queryKey: ["properties", filters],
    queryFn: async () => {
      const searchParams = Object.entries(filters)
        .filter(([, value]) => value !== undefined && value !== "")
        .map(
          ([key, value]) =>
            `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
        );
      searchParams.push("limit=100");
      const data = await apiGet<unknown>(`/properties?${searchParams.join("&")}`);
      return propertyListSchema.parse(data);
    }
  });

  return { ...query, properties: query.data ?? [] };
}
