import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { propertyListSchema, propertySchema } from "@/lib/schemas";
import type { Property, PropertyFilters } from "@/types/api";

export type { PropertyFilters } from "@/types/api";

export function parseProperty(value: unknown): Property {
  return propertySchema.parse(value);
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
      searchParams.set("limit", "100");
      const query = searchParams.toString();
      const data = await apiGet<unknown>(
        query ? `/properties?${query}` : "/properties"
      );
      return propertyListSchema.parse(data);
    }
  });
}
