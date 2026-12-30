import { useMutation } from "@tanstack/react-query";
import { apiPost } from "@/lib/api";
import toast from "react-hot-toast";

export interface SentinelProcessOptions {
  start_date?: string;
  end_date?: string;
  max_cloud_cover?: number;
}

export interface SentinelProcessResponse {
  scene_id: string;
  datetime: string;
  cloud_cover: number;
  elements_created: Array<{ id: string; category: string; area_ha: number }>;
  indicators_created: Array<{ code: string; value: number }>;
  disclaimer: string;
}

function summarizeElements(elements: SentinelProcessResponse["elements_created"]): string {
  const counts = elements.reduce((acc, el) => {
    acc[el.category] = (acc[el.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  return Object.entries(counts)
    .map(([cat, count]) => `${count} ${cat}${count > 1 ? "s" : ""}`)
    .join(", ");
}

export function useSentinelProcess(propertyId: string) {
  return useMutation<SentinelProcessResponse, Error, SentinelProcessOptions | undefined>({
    mutationFn: (options) =>
      apiPost<SentinelProcessResponse>(`/properties/${propertyId}/sentinel/process-and-save`, options),
    onSuccess: (data) => {
      const summary = summarizeElements(data.elements_created);
      toast.success(`${data.elements_created.length} elementos criados: ${summary}`);
    },
    onError: (err) => {
      toast.error(`Falha ao processar Sentinel-2: ${err.message}`);
    },
  });
}