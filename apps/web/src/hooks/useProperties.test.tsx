import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useProperties } from "./useProperties";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("useProperties", () => {
  it("normalizaAreaEPerimetroEFiltraPeloContratoDaApi", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      expect(String(input)).toContain("?name=Serra&state=MG&limit=100");
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => [
          {
            id: "p1",
            owner_id: "u1",
            name: "Fazenda Serra",
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [-44, -20],
                  [-43, -20],
                  [-43, -19],
                  [-44, -20]
                ]
              ]
            },
            area_ha: "12.3000",
            perimeter_m: "1500.00",
            municipality: "Santa Barbara",
            state: "MG",
            fiscal_module_ha: "10.0000",
            size_class: "small",
            activities: ["pecuaria"],
            geometry_source: "user_drawing",
            validation_status: "validated",
            created_at: "2026-11-28T00:00:00Z",
            inferences: []
          }
        ]
      };
    });
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(
      () => useProperties({ name: "Serra", state: "MG" }),
      { wrapper }
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.[0].area_ha).toBe(12.3);
    expect(result.current.data?.[0].perimeter_m).toBe(1500);
  });
});
