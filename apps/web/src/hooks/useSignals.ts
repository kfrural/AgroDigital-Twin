import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import { alertListSchema, indicatorListSchema } from "@/lib/schemas";
import type { Alert, Indicator } from "@/types/api";

export function useIndicators(propertyId: string | undefined) {
  const query = useQuery<Indicator[]>({
    queryKey: ["indicators", propertyId],
    enabled: Boolean(propertyId),
    queryFn: async () =>
      indicatorListSchema.parse(
        await apiGet<unknown>(`/properties/${propertyId}/indicators`)
      )
  });

  return { ...query, indicators: query.data ?? [] };
}

export function useAlerts(propertyId: string | undefined) {
  const query = useQuery<Alert[]>({
    queryKey: ["alerts", propertyId],
    enabled: Boolean(propertyId),
    queryFn: async () =>
      alertListSchema.parse(await apiGet<unknown>(`/properties/${propertyId}/alerts`))
  });

  return { ...query, alerts: query.data ?? [] };
}
