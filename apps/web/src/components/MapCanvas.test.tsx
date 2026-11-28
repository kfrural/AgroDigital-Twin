import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MapCanvas from "./MapCanvas";

const maplibreMock = vi.hoisted(() => ({
  flyTo: vi.fn(),
  mapRemove: vi.fn(),
  setLngLat: vi.fn(() => ({ addTo: vi.fn() })),
  markerRemove: vi.fn()
}));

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

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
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

    expect(maplibreMock.flyTo).toHaveBeenCalledWith(
      expect.objectContaining({ center: [-43.9, -19.9], zoom: 14 })
    );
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
});
