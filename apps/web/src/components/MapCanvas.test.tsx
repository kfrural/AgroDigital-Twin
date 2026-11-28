import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SATELLITE_TILE_URL, SATELLITE_ATTRIBUTION } from "@/lib/mapConfig";
import MapCanvas from "./MapCanvas";

const maplibreMock = vi.hoisted(() => ({
  addLayer: vi.fn(),
  addSource: vi.fn(),
  deferLoad: false,
  flyTo: vi.fn(),
  getLayer: vi.fn(() => true),
  getStyle: vi.fn(() => ({
    layers: [
      { id: "custom-base", layout: { visibility: "visible" } },
      { id: "custom-labels", layout: { visibility: "none" } }
    ]
  })),
  loadCallbacks: [] as Array<() => void>,
  mapRemove: vi.fn(),
  setData: vi.fn(),
  setLayoutProperty: vi.fn(),
  setLngLat: vi.fn(() => ({ addTo: vi.fn() })),
  markerRemove: vi.fn()
}));

vi.mock("maplibre-gl", () => ({
  default: {
    Map: class {
      on(event: string, callback: () => void) {
        if (event === "load") {
          maplibreMock.loadCallbacks.push(callback);
          if (!maplibreMock.deferLoad) {
            callback();
          }
        }
      }
      addControl() {}
      addSource = maplibreMock.addSource;
      addLayer = maplibreMock.addLayer;
      getLayer = maplibreMock.getLayer;
      getSource() {
        return { setData: maplibreMock.setData };
      }
      getStyle = maplibreMock.getStyle;
      remove = maplibreMock.mapRemove;
      off() {}
      flyTo = maplibreMock.flyTo;
      setLayoutProperty = maplibreMock.setLayoutProperty;
    },
    NavigationControl: class {},
    Marker: class {
      setLngLat = maplibreMock.setLngLat;
      remove = maplibreMock.markerRemove;
    }
  }
}));

beforeEach(() => {
  vi.clearAllMocks();
  maplibreMock.deferLoad = false;
  maplibreMock.loadCallbacks.length = 0;
});

afterEach(() => {
  vi.clearAllMocks();
  maplibreMock.deferLoad = false;
  maplibreMock.loadCallbacks.length = 0;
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
          name: "Fazenda",
          municipality: "Belo Horizonte",
          areaHa: 10,
          activities: ["agriculture"],
          geometry: {
            type: "Polygon",
            coordinates: [[[-44, -20], [-43, -20], [-43, -19], [-44, -20]]]
          }
        }]}
        focusLocation={focusLocation}
      />
    );

    expect(maplibreMock.mapRemove).not.toHaveBeenCalled();
  });

  it("adiciona a camada de satélite abaixo da base e oculta por padrão", () => {
    render(<MapCanvas properties={[]} />);

    expect(maplibreMock.addSource).toHaveBeenCalledWith("basemap-satellite", {
      type: "raster",
      tiles: [DEFAULT_SATELLITE_TILE_URL],
      tileSize: 256,
      attribution: SATELLITE_ATTRIBUTION
    });
    expect(maplibreMock.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "basemap-satellite",
        source: "basemap-satellite",
        layout: { visibility: "none" }
      }),
      "custom-base"
    );
  });

  it("alterna ruas e satélite sem recriar o mapa ou alterar overlays", () => {
    const focusLocation = {
      id: "1",
      label: "Belo Horizonte",
      latitude: -19.9,
      longitude: -43.9,
      source: "OpenStreetMap Nominatim"
    };
    render(<MapCanvas properties={[]} focusLocation={focusLocation} />);
    maplibreMock.setData.mockClear();

    fireEvent.click(screen.getByRole("button", { name: "Satélite" }));

    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith(
      "basemap-satellite",
      "visibility",
      "visible"
    );
    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith("custom-base", "visibility", "none");
    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith("custom-labels", "visibility", "none");
    expect(maplibreMock.mapRemove).not.toHaveBeenCalled();
    expect(maplibreMock.markerRemove).not.toHaveBeenCalled();
    expect(maplibreMock.setData).not.toHaveBeenCalled();

    maplibreMock.setLayoutProperty.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Ruas" }));

    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith(
      "basemap-satellite",
      "visibility",
      "none"
    );
    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith("custom-base", "visibility", "visible");
    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith("custom-labels", "visibility", "none");
  });

  it("aplica o satélite escolhido antes do carregamento do estilo", () => {
    maplibreMock.deferLoad = true;
    render(<MapCanvas properties={[]} />);

    fireEvent.click(screen.getByRole("button", { name: "Satélite" }));
    act(() => {
      maplibreMock.loadCallbacks[0]();
    });

    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith(
      "basemap-satellite",
      "visibility",
      "visible"
    );
    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith("custom-base", "visibility", "none");
  });
});
