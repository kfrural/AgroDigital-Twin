import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SpectralIndexOutput } from "@/types/api";
import { useSpectralIndices } from "./useSpectralIndices";

const originalFetch = globalThis.fetch;

function spectralIndexFixture(overrides: Partial<SpectralIndexOutput> = {}): SpectralIndexOutput {
  return {
    code: "NDVI",
    value: 0.65,
    unit: "ratio",
    method: "NDVI_sentinel2_zonal_mean",
    pixel_count: 1000,
    valid_pixel_count: 950,
    computed_at: "2026-12-21T12:00:00Z",
    ...overrides
  };
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" }
  });
}

function renderHookWithFetch(propertyId: string | undefined) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useSpectralIndices(propertyId), {
    wrapper
  });
}

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
  vi.clearAllMocks();
});

describe("useSpectralIndices", () => {
  it("busca os índices espectrais da propriedade", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse([spectralIndexFixture()])
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHookWithFetch("p1");

    await waitFor(() => expect(result.current.spectralIndices.length).toBe(1));
    expect(result.current.spectralIndices[0].code).toBe("NDVI");
    expect(result.current.spectralIndices[0].value).toBe(0.65);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1/spectral-indices",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("aceita índices sem data de cálculo no item, como retornados pela API", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse([
        {
          code: "NDVI",
          value: 0.62,
          unit: "índice",
          method: "cálculo simulado",
          pixel_count: 0,
          valid_pixel_count: 0
        }
      ])
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHookWithFetch("p1");

    await waitFor(() => expect(result.current.spectralIndices.length).toBe(1));
    expect(result.current.spectralIndices[0].computed_at).toBeUndefined();
  });

  it("retorna array vazio quando a propriedade não é informada", () => {
    const { result } = renderHookWithFetch(undefined);
    expect(result.current.spectralIndices).toEqual([]);
  });
});
