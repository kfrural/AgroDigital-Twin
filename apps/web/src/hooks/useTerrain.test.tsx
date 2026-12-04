import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTerrain } from "./useTerrain";

const emptyCollection = { type: "FeatureCollection", features: [] };
const originalFetch = globalThis.fetch;

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
  vi.clearAllMocks();
});

describe("useTerrain", () => {
  it("carrega terreno e devolve estado indisponível", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              property_id: "p1",
              status: "unavailable",
              stale: false,
              generated_at: "2026-12-04T12:00:00Z",
              sources: [],
              topography: null,
              vegetation: emptyCollection,
              water: emptyCollection,
              limitations: ["Overpass indisponível"]
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          )
      )
    );

    const { result } = renderHook(() => useTerrain("p1"), {
      wrapper: createWrapper()
    });

    await waitFor(() => expect(result.current.data?.status).toBe("unavailable"));
    expect(result.current.data?.limitations).toContain("Overpass indisponível");
  });

  it("não consulta sem identificador da propriedade", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useTerrain(undefined), {
      wrapper: createWrapper()
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
