import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Property } from "@/types/api";
import HomePage from "./HomePage";

const originalFetch = globalThis.fetch;

const maplibreMock = vi.hoisted(() => ({
  clickCallbacks: [] as Array<(event: { lngLat: { lng: number; lat: number } }) => void>,
  flyTo: vi.fn(),
  mapRemove: vi.fn(),
  setLngLat: vi.fn(() => ({ addTo: vi.fn() })),
  markerRemove: vi.fn()
}));

vi.mock("maplibre-gl", () => ({
  default: {
    Map: class {
      on(event: string, callback: (event: unknown) => void) {
        if (event === "load") {
          callback({});
        }
        if (event === "click") {
          maplibreMock.clickCallbacks.push(
            callback as (event: { lngLat: { lng: number; lat: number } }) => void
          );
        }
      }
      addControl() {}
      addSource() {}
      addLayer() {}
      getSource() {
        return { setData: vi.fn() };
      }
      remove = maplibreMock.mapRemove;
      off() {}
      flyTo = maplibreMock.flyTo;
    },
    NavigationControl: class {},
    Marker: class {
      setLngLat = maplibreMock.setLngLat;
      remove = maplibreMock.markerRemove;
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

function renderHomeWithFetch(payload: unknown) {
  const response =
    payload instanceof Response
      ? payload
      : new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
  const fetchMock = vi.fn(async () => response.clone());
  vi.stubGlobal("fetch", fetchMock);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function clickMapTwice() {
  fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
  for (const point of [
    [-43.9, -19.9],
    [-43.8, -19.9]
  ]) {
    act(() => {
      maplibreMock.clickCallbacks.at(-1)?.({
        lngLat: { lng: point[0], lat: point[1] }
      });
    });
  }
}

beforeEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  sessionStorage.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
  sessionStorage.clear();
  maplibreMock.clickCallbacks.length = 0;
  vi.clearAllMocks();
});

describe("HomePage", () => {
  it("envia filtros e mostra a mesma lista no mapa", async () => {
    renderHomeWithFetch([propertyFixture()]);
    fireEvent.change(screen.getByLabelText("Município"), {
      target: { value: "Santa Bárbara" }
    });
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining("municipality=Santa%20B%C3%A1rbara"),
        expect.anything()
      )
    );
    await waitFor(() =>
      expect(screen.getByTestId("map-property-count").textContent).toBe("1")
    );
  });

  it("bloqueia cadastro com menos de três vértices", async () => {
    renderHomeWithFetch([]);
    clickMapTwice();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar propriedade" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Desenhe pelo menos três vértices."
    );
  });

  it("oferece login quando a listagem responde 401", async () => {
    renderHomeWithFetch(
      new Response(JSON.stringify({ detail: "Unauthorized" }), { status: 401 })
    );
    expect(await screen.findByRole("link", { name: "Ir para login" })).toBeTruthy();
  });
});
