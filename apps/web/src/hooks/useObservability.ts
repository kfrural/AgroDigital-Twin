import { useMutation, useQuery } from "@tanstack/react-query";
import { apiGet, apiPost } from "@/lib/api";
import type {
  CarAuditReport,
  CropModelInfo,
  CropPrediction,
  CreditRiskReport,
  DashboardSummary,
  NdviTimeSeries,
  RagDocument,
  RagQueryResponse,
  WeatherForecast,
} from "@/types/api";

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString();
}

export function useDashboardSummary() {
  return useQuery<DashboardSummary>({
    queryKey: ["dashboard-summary"],
    queryFn: async () => apiGet<DashboardSummary>("/dashboard/summary")
  });
}

export type NdviTimeSeriesOptions = {
  startDate?: string;
  endDate?: string;
  includeNdwi?: boolean;
};

export function useNdviTimeSeries(
  propertyId: string | undefined,
  days = 90,
  options: NdviTimeSeriesOptions = {}
) {
  const { startDate, endDate, includeNdwi = false } = options;
  return useQuery<NdviTimeSeries>({
    queryKey: ["ndvi-timeseries", propertyId, days, startDate, endDate, includeNdwi],
    enabled: Boolean(propertyId),
    queryFn: async () =>
      apiPost<NdviTimeSeries>(`/properties/${propertyId}/ndvi/timeseries`, {
        property_id: propertyId,
        start_date: startDate ? new Date(`${startDate}T00:00:00Z`).toISOString() : isoDaysAgo(days),
        end_date: endDate ? new Date(`${endDate}T23:59:59Z`).toISOString() : new Date().toISOString(),
        interpolation: true,
        max_cloud_cover: 20.0,
        include_ndwi: includeNdwi
      })
  });
}

export function useWeatherForecast(propertyId: string | undefined, days = 7) {
  return useQuery<WeatherForecast>({
    queryKey: ["weather-forecast", propertyId, days],
    enabled: Boolean(propertyId),
    staleTime: 30 * 60 * 1000,
    queryFn: async () =>
      apiGet<WeatherForecast>(
        `/properties/${propertyId}/climate/forecast?days=${days}`
      )
  });
}

export function useCreditRisk(propertyId: string | undefined) {
  return useQuery<CreditRiskReport>({
    queryKey: ["credit-risk", propertyId],
    enabled: Boolean(propertyId),
    queryFn: async () =>
      apiGet<CreditRiskReport>(`/properties/${propertyId}/credit-risk`)
  });
}

export function useCarAuditReport(propertyId: string | undefined) {
  return useQuery<CarAuditReport>({
    queryKey: ["car-audit-report", propertyId],
    enabled: Boolean(propertyId),
    queryFn: async () =>
      apiGet<CarAuditReport>(`/properties/${propertyId}/car-audit/report`)
  });
}

export function useCropModelInfo(propertyId: string | undefined) {
  return useQuery<CropModelInfo>({
    queryKey: ["crop-model-info", propertyId],
    enabled: Boolean(propertyId),
    queryFn: async () =>
      apiGet<CropModelInfo>(`/properties/${propertyId}/crop-prediction/model-info`)
  });
}

export function useCropPrediction(propertyId: string | undefined, enabled = false) {
  return useQuery<CropPrediction[]>({
    queryKey: ["crop-prediction", propertyId],
    enabled: Boolean(propertyId) && enabled,
    queryFn: async () =>
      apiGet<CropPrediction[]>(`/properties/${propertyId}/crop-prediction/predict`)
  });
}

export function useRagDocuments() {
  return useQuery<RagDocument[]>({
    queryKey: ["rag-documents"],
    queryFn: async () => apiGet<RagDocument[]>("/rag/documents")
  });
}

export function useRagQuery(propertyId?: string) {
  return useMutation<RagQueryResponse, Error, { query: string; category?: string }>({
    mutationFn: async (payload) =>
      apiPost<RagQueryResponse>("/rag/query", {
        query: payload.query,
        property_id: propertyId || undefined,
        category: payload.category || undefined,
        top_k: 4
      })
  });
}
