import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TerritoryElement } from "@/types/api";
import {
  useCreateElement,
  useDeleteElement,
  useElements,
  useUpdateElement,
  useValidateElement
} from "./useElements";

const originalFetch = globalThis.fetch;

function elementFixture(): TerritoryElement {
  return {
    id: "e1",
    property_id: "p1",
    source_id: null,
    category: "casa",
    name: "Casa principal",
    geometry: { type: "Point", coordinates: [-43.85, -19.85] },
    attributes: {},
    confidence: null,
    detection_method: null,
    observed_at: null,
    validation_status: "validated",
    created_at: "2026-11-29T00:00:00Z"
  };
}

function createWrapper(
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  })
) {
  return ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" }
  });
}

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
  vi.clearAllMocks();
});

describe("useElements", () => {
  it("carrega os elementos da propriedade", async () => {
    const fetchMock = vi.fn(async () => jsonResponse([elementFixture()]));
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useElements("p1"), {
      wrapper: createWrapper()
    });

    await waitFor(() => expect(result.current.elements).toHaveLength(1));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1/elements",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("cria um elemento na propriedade", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(elementFixture(), 201));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useCreateElement(), {
      wrapper: createWrapper()
    });

    await result.current.mutateAsync({
      propertyId: "p1",
      payload: {
        category: "casa",
        name: "Casa principal",
        geometry: { type: "Point", coordinates: [-43.85, -19.85] }
      }
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1/elements",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining("Casa principal")
      })
    );
  });

  it("edita um elemento existente", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(elementFixture()));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useUpdateElement(), {
      wrapper: createWrapper()
    });

    await result.current.mutateAsync({
      propertyId: "p1",
      elementId: "e1",
      payload: { name: "Casa revisada" }
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1/elements/e1",
      expect.objectContaining({
        method: "PATCH",
        body: expect.stringContaining("Casa revisada")
      })
    );
  });

  it("exclui um elemento existente", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useDeleteElement(), {
      wrapper: createWrapper()
    });

    await result.current.mutateAsync({ propertyId: "p1", elementId: "e1" });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1/elements/e1",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("valida uma sugestão e invalida elementos e propriedade", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ ...elementFixture(), validation_status: "confirmed" })
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
    });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useValidateElement(), {
      wrapper: createWrapper(client)
    });

    await result.current.mutateAsync({
      propertyId: "p1",
      elementId: "e1",
      payload: { status: "confirmed" }
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1/elements/e1/validation",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ status: "confirmed" })
      })
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["elements", "p1"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["property", "p1"] });
  });
});
