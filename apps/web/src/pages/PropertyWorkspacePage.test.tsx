import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOKEN_KEY } from "@/lib/auth";
import type { Property } from "@/types/api";
import PropertyWorkspacePage from "./PropertyWorkspacePage";

vi.mock("maplibre-gl", () => ({
  default: {
    Map: class {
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
      getStyle() {
        return { layers: [{ id: "osm" }] };
      }
      getSource() {
        return { setData: vi.fn() };
      }
      remove() {}
      off() {}
      flyTo() {}
      setLayoutProperty() {}
    },
    NavigationControl: class {},
    Marker: class {
      setLngLat() {
        return this;
      }
      addTo() {
        return this;
      }
      on() {}
      getLngLat() {
        return { lng: 0, lat: 0 };
      }
      remove() {}
    }
  }
}));

function propertyFixture(): Property {
  return {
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
          [-44, -19],
          [-44, -20]
        ]
      ]
    },
    area_ha: 12.3,
    perimeter_m: 1500,
    municipality: "Belo Horizonte",
    state: "MG",
    fiscal_module_ha: null,
    size_class: null,
    activities: ["agricultura"],
    geometry_source: "user_drawing",
    validation_status: "validated",
    created_at: "2026-11-28T00:00:00Z",
    inferences: []
  };
}

function renderWorkspace(entry: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      const payload = url.includes("/terrain")
        ? {
            property_id: "p1",
            status: "unavailable",
            stale: false,
            generated_at: "2026-12-04T12:00:00Z",
            sources: [],
            topography: null,
            vegetation: { type: "FeatureCollection", features: [] },
            water: { type: "FeatureCollection", features: [] },
            limitations: ["OpenStreetMap indisponível"]
          }
        : url.includes("/elements")
          ? []
          : propertyFixture();
      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    })
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, structuralSharing: false } }
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route
            path="/propriedades/:id"
            element={<PropertyWorkspacePage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  sessionStorage.setItem(TOKEN_KEY, "token-valido");
});

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("PropertyWorkspacePage", () => {
  it("abre no painel mapa e desenho por padrão e alterna para análise", async () => {
    renderWorkspace("/propriedades/p1");

    expect(
      await screen.findByRole("tab", { name: "Mapa e desenho", selected: true })
    ).toBeTruthy();
    expect(
      await screen.findByLabelText("Visor de desenho técnico")
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Análise e relatório" }));
    expect(
      await screen.findByText("Análise completa da propriedade")
    ).toBeTruthy();
  });

  it("respeita ?view=analise na URL", async () => {
    renderWorkspace("/propriedades/p1?view=analise");

    expect(
      await screen.findByRole("tab", { name: "Análise e relatório", selected: true })
    ).toBeTruthy();
  });

  it("abre a aba Desenho com ?view=desenho e mostra o visor em largura integral", async () => {
    renderWorkspace("/propriedades/p1?view=desenho");

    expect(
      await screen.findByRole("tab", { name: "Desenho", selected: true })
    ).toBeTruthy();
    expect(
      await screen.findByLabelText("Visor de desenho técnico")
    ).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Mapa e desenho", selected: true })).toBeNull();
  });
});
