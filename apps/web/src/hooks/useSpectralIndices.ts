import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { spectralIndexListSchema } from "@/lib/schemas";
import type { SpectralIndexOutput } from "@/types/api";

export function useSpectralIndices(propertyId: string | undefined) {
  const query = useQuery<SpectralIndexOutput[]>({
    queryKey: ["spectral-indices", propertyId],
    enabled: Boolean(propertyId),
    queryFn: async () =>
      spectralIndexListSchema.parse(
        await apiGet<unknown>(`/properties/${propertyId}/spectral-indices`)
      ),
  });

  return { ...query, spectralIndices: query.data ?? [] };
}
