import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import {
  territoryElementListSchema,
  territoryElementSchema,
  territoryElementValidationSchema
} from "@/lib/schemas";
import type {
  TerritoryElement,
  TerritoryElementCreatePayload,
  TerritoryElementUpdatePayload,
  TerritoryElementValidationPayload
} from "@/types/api";

type ElementScope = { propertyId: string };
type ElementTarget = ElementScope & { elementId: string };

function invalidateElements(queryClient: ReturnType<typeof useQueryClient>, propertyId: string) {
  queryClient.invalidateQueries({ queryKey: ["elements", propertyId] });
  queryClient.invalidateQueries({ queryKey: ["property", propertyId] });
}

export function useElements(propertyId: string | undefined) {
  const query = useQuery<TerritoryElement[]>({
    queryKey: ["elements", propertyId],
    enabled: Boolean(propertyId),
    queryFn: async () =>
      territoryElementListSchema.parse(
        await apiGet<unknown>(`/properties/${propertyId}/elements`)
      )
  });

  return { ...query, elements: query.data ?? [] };
}

export function useCreateElement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      propertyId,
      payload
    }: ElementScope & { payload: TerritoryElementCreatePayload }) =>
      territoryElementSchema.parse(
        await apiPost<unknown>(`/properties/${propertyId}/elements`, payload)
      ),
    onSuccess: (_element, variables) => invalidateElements(queryClient, variables.propertyId)
  });
}

export function useUpdateElement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      propertyId,
      elementId,
      payload
    }: ElementTarget & { payload: TerritoryElementUpdatePayload }) =>
      territoryElementSchema.parse(
        await apiPatch<unknown>(
          `/properties/${propertyId}/elements/${elementId}`,
          payload
        )
      ),
    onSuccess: (_element, variables) => invalidateElements(queryClient, variables.propertyId)
  });
}

export function useDeleteElement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ propertyId, elementId }: ElementTarget) =>
      apiDelete<void>(`/properties/${propertyId}/elements/${elementId}`),
    onSuccess: (_result, variables) => invalidateElements(queryClient, variables.propertyId)
  });
}

export function useValidateElement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      propertyId,
      elementId,
      payload
    }: ElementTarget & { payload: TerritoryElementValidationPayload }) =>
      territoryElementSchema.parse(
        await apiPost<unknown>(
          `/properties/${propertyId}/elements/${elementId}/validation`,
          territoryElementValidationSchema.parse(payload)
        )
      ),
    onSuccess: (_element, variables) => invalidateElements(queryClient, variables.propertyId)
  });
}
