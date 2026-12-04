import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { terrainSnapshotSchema } from "@/lib/schemas";
import type { TerrainSnapshot } from "@/types/api";

export function parseTerrain(value: unknown): TerrainSnapshot {
  return terrainSnapshotSchema.parse(value);
}

export function useTerrain(propertyId: string | undefined) {
  return useQuery<TerrainSnapshot>({
    queryKey: ["terrain", propertyId],
    enabled: Boolean(propertyId),
    queryFn: async () =>
      parseTerrain(await apiGet<unknown>(`/properties/${propertyId}/terrain`))
  });
}
