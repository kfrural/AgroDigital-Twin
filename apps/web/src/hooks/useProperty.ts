import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "@/lib/api";
import type { GeoJsonGeometry, Property } from "@/types/api";
import { parseProperty } from "./useProperties";

export type PropertyCreatePayload = {
  name: string;
  geometry: GeoJsonGeometry;
  municipality?: string | null;
  state?: string | null;
  fiscal_module_ha?: number | null;
  activities?: string[];
  geometry_source?: string;
};

export type PropertyUpdatePayload = Partial<{
  name: string;
  municipality: string | null;
  state: string | null;
  activities: string[];
  geometry_source: string;
  validation_status: string;
  inferences: Property["inferences"];
}>;

export type PropertyGeometryUpdatePayload = {
  geometry: GeoJsonGeometry;
  inferences: Property["inferences"];
};

export function useProperty(id: string | undefined) {
  return useQuery<Property>({
    queryKey: ["property", id],
    enabled: Boolean(id),
    queryFn: async () => parseProperty(await apiGet<unknown>(`/properties/${id}`))
  });
}

export function useCreateProperty() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: PropertyCreatePayload) =>
      apiPost<Property>("/properties", payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["properties"] })
  });
}

export function useCreateDemoProperty() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost<Property>("/properties/demo", {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["properties"] })
  });
}

export function useUpdateProperty() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: PropertyUpdatePayload }) =>
      parseProperty(await apiPatch<unknown>(`/properties/${id}`, payload)),
    onSuccess: (property) => {
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      queryClient.invalidateQueries({ queryKey: ["property", property.id] });
    }
  });
}

export function useUpdatePropertyGeometry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      geometry,
      inferences
    }: { id: string } & PropertyGeometryUpdatePayload) =>
      parseProperty(
        await apiPut<unknown>(`/properties/${id}/geometry`, { geometry, inferences })
      ),
    onSuccess: (property) => {
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      queryClient.invalidateQueries({ queryKey: ["property", property.id] });
    }
  });
}

export function useDeleteProperty() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/properties/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["properties"] })
  });
}
