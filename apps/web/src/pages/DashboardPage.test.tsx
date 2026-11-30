import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Property } from "@/types/api";
import DashboardPage from "./DashboardPage";

const originalFetch = globalThis.fetch;

vi.mock("maplibre-gl", () => {
  class MockMap {
    on(event: string, callback: () => void) {
      if (event === "load") {
        callback();
      }
    }
    addControl() {}
    addSource() {}
    addLayer() {}
    getLayer() {
      return true;
    }
    getSource() {
      return { setData: vi.fn() };
    }
    getStyle() {
      return { layers: [{ id: "osm" }] };
    }
    remove() {}
    off() {}
    flyTo() {}
    setLayoutProperty() {}
  }

  return {
    default: { Map: MockMap, NavigationControl: class {}, Marker: class {} },
    Map: MockMap,
    NavigationControl: class {},
    Marker: class {}
  };
});

function propertyFixture(): Property {
  return {
    id: "p1",
    owner_id: "u1",
    name: "Fazenda Serra",
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [-43.9, -19.9],
          [-43.8, -19.9],
          [-43.8, -19.8],
          [-43.9, -19.9]
        ]
      ]
    },
    area_ha: 12.3,
    perimeter_m: 1500,
    municipality: "Santa Bárbara",
    state: "MG",
    fiscal_module_ha: 10,
    size_class: "pequena",
    activities: ["pecuaria"],
    geometry_source: "user_drawing",
    validation_status: "validated",
    created_at: "2026-11-28T00:00:00Z",
    inferences: []
  };
}

function renderDashboard(payload: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "content-type": "application/json" }
      })
    )
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
  vi.clearAllMocks();
});

describe("DashboardPage", () => {
  it("organiza mapa e ficha em regiões distintas", async () => {
    renderDashboard([propertyFixture()]);

    const panel = screen.getByRole("complementary", { name: "Ficha da propriedade" });
    expect(within(panel).getByText("Resumo da listagem")).toBeTruthy();
    expect(within(panel).getByRole("button", { name: "Cadastrar propriedade" })).toBeTruthy();
    expect(await screen.findByText("Fazenda Serra")).toBeTruthy();
  });

  it("mostra o mapa e a propriedade carregada", async () => {
    renderDashboard([propertyFixture()]);

    expect(
      screen.getByRole("heading", { name: "Propriedades acompanhadas" })
    ).toBeTruthy();
    expect(await screen.findByText("Fazenda Serra")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Abrir" })).toBeTruthy();
    expect(screen.getByTestId("map-property-count").textContent).toBe("1");
  });

  it("informa quando não há propriedades cadastradas", async () => {
    renderDashboard([]);

    expect(await screen.findByText("Nenhuma propriedade cadastrada.")).toBeTruthy();
  });
});
