import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MapCanvas from "./MapCanvas";

const maplibreMock = vi.hoisted(() => ({
  clickCallbacks: [] as Array<(event: { lngLat: { lng: number; lat: number } }) => void>,
  flyTo: vi.fn(),
  mapRemove: vi.fn(),
  setLngLat: vi.fn(() => ({ addTo: vi.fn() })),
  markerRemove: vi.fn(),
  sources: new Map<string, { setData: (data: GeoJSON.FeatureCollection) => void }>()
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
      addSource(id: string) {
        maplibreMock.sources.set(id, { setData: vi.fn() });
      }
      addLayer() {}
      getSource(id: string) {
        return maplibreMock.sources.get(id);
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

beforeEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  maplibreMock.sources.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  maplibreMock.sources.clear();
  vi.clearAllMocks();
});

describe("MapCanvas", () => {
  it("centraliza o mapa e marca o resultado da busca", () => {
    render(
      <MapCanvas
        properties={[]}
        focusLocation={{
          id: "1",
          label: "Belo Horizonte",
          latitude: -19.9,
          longitude: -43.9,
          source: "OpenStreetMap Nominatim"
        }}
      />
    );

    expect(maplibreMock.flyTo).toHaveBeenCalledWith({ center: [-43.9, -19.9], zoom: 14 });
    expect(maplibreMock.setLngLat).toHaveBeenCalledWith([-43.9, -19.9]);
  });

  it("mantém a instância do mapa quando as propriedades mudam", () => {
    const focusLocation = {
      id: "1",
      label: "Belo Horizonte",
      latitude: -19.9,
      longitude: -43.9,
      source: "OpenStreetMap Nominatim"
    };
    const { rerender } = render(<MapCanvas properties={[]} focusLocation={focusLocation} />);

    rerender(
      <MapCanvas
        properties={[{
          id: "p1",
          owner_id: "u1",
          name: "Fazenda",
          municipality: "Belo Horizonte",
          state: "MG",
          geometry: {
            type: "Polygon",
            coordinates: [[[-44, -20], [-43, -20], [-43, -19], [-44, -20]]]
          },
          area_ha: 10,
          perimeter_m: 1000,
          fiscal_module_ha: null,
          size_class: null,
          activities: ["agricultura"],
          geometry_source: "user_drawing",
          validation_status: "validated",
          created_at: "2026-11-28T00:00:00Z",
          inferences: []
        }]}
        focusLocation={focusLocation}
      />
    );

    expect(maplibreMock.mapRemove).not.toHaveBeenCalled();
  });

  it("limpa os vértices internos e a source draft quando o sinal de reset muda", () => {
    const { rerender } = render(<MapCanvas properties={[]} />);

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    act(() => {
      maplibreMock.clickCallbacks.at(-1)?.({
        lngLat: { lng: -43.9, lat: -19.9 }
      });
    });

    expect(screen.getByText("1 vértices")).toBeTruthy();
    const draftSetData = maplibreMock.sources.get("draft")?.setData;
    expect(draftSetData).toBeDefined();

    rerender(<MapCanvas properties={[]} draftResetKey={1} />);

    expect(screen.getByText("0 vértices")).toBeTruthy();
    expect(draftSetData).toHaveBeenLastCalledWith({ type: "FeatureCollection", features: [] });
    expect(maplibreMock.mapRemove).not.toHaveBeenCalled();
  });
});
