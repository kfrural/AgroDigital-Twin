import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TerrainSnapshot } from "@/types/api";
import TerrainPanel from "./TerrainPanel";

const emptyCollection = { type: "FeatureCollection" as const, features: [] };
const originalFetch = globalThis.fetch;

function collectionWithTwoFeatures() {
  return {
    type: "FeatureCollection" as const,
    features: [
      {
        type: "Feature" as const,
        properties: { name: "Mata" },
        geometry: {
          type: "Polygon" as const,
          coordinates: [
            [
              [-43.9, -19.9],
              [-43.8, -19.9],
              [-43.8, -19.8],
              [-43.9, -19.9]
            ]
          ]
        }
      },
      {
        type: "Feature" as const,
        properties: { name: "Capoeira" },
        geometry: {
          type: "Polygon" as const,
          coordinates: [
            [
              [-43.7, -19.9],
              [-43.6, -19.9],
              [-43.6, -19.8],
              [-43.7, -19.9]
            ]
          ]
        }
      }
    ]
  };
}

function snapshot(overrides: Partial<TerrainSnapshot>): TerrainSnapshot {
  return {
    property_id: "p1",
    status: "ok",
    stale: false,
    generated_at: "2026-12-04T12:00:00Z",
    sources: [],
    topography: null,
    vegetation: emptyCollection,
    water: emptyCollection,
    limitations: [],
    ...overrides
  };
}

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

function renderPanel(payload: TerrainSnapshot) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "content-type": "application/json" }
        })
    )
  );
  return render(<TerrainPanel propertyId="p1" />, { wrapper: createWrapper() });
}

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
  vi.clearAllMocks();
});

describe("TerrainPanel", () => {
  it("mostra indisponível sem inventar valores", async () => {
    renderPanel(
      snapshot({
        status: "unavailable",
        limitations: ["Overpass indisponível"]
      })
    );

    expect((await screen.findAllByText(/indisponível/i)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Elevação média/i)).toBeNull();
    expect(screen.getByText("Overpass indisponível")).toBeTruthy();
  });

  it("mostra topografia e contagens quando há dados", async () => {
    renderPanel(
      snapshot({
        status: "partial",
        topography: {
          samples: [],
          min_elevation_m: 402,
          max_elevation_m: 443,
          mean_elevation_m: 422.5,
          relief_m: 41,
          method: "amostragem",
          validation_status: "derived"
        },
        vegetation: collectionWithTwoFeatures(),
        limitations: ["OSM pode não cobrir toda a área"]
      })
    );

    expect(await screen.findByText("402 m")).toBeTruthy();
    expect(await screen.findByText("2 feições")).toBeTruthy();
  });

  it("exibe aviso de snapshot antigo", async () => {
    renderPanel(
      snapshot({
        status: "partial",
        stale: true,
        topography: null
      })
    );

    expect(
      await screen.findByText(/Dados podem estar desatualizados/i)
    ).toBeTruthy();
  });
});
