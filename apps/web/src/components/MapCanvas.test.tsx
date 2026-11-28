import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MapCanvas from "./MapCanvas";
import type { GeoJsonGeometry } from "@/types/api";

const maplibreMock = vi.hoisted(() => ({
  clickCallbacks: [] as Array<(event: { lngLat: { lng: number; lat: number } }) => void>,
  dragEndCallbacks: [] as Array<() => void>,
  markerOptions: [] as Array<{ draggable?: boolean }>,
  draggedLngLat: { lng: 0, lat: 0 },
  flyTo: vi.fn(),
  mapRemove: vi.fn(),
  setLngLat: vi.fn(),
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
      private dragCallbacks: Array<() => void> = [];

      constructor(options: { draggable?: boolean } = {}) {
        maplibreMock.markerOptions.push(options);
      }
      setLngLat(coordinates: [number, number]) {
        maplibreMock.setLngLat(coordinates);
        return this;
      }
      addTo() {
        return this;
      }
      on(event: string, callback: () => void) {
        if (event === "dragend") {
          maplibreMock.dragEndCallbacks.push(callback);
          this.dragCallbacks.push(callback);
        }
        return this;
      }
      getLngLat() {
        return maplibreMock.draggedLngLat;
      }
      remove() {
        maplibreMock.markerRemove();
        maplibreMock.dragEndCallbacks = maplibreMock.dragEndCallbacks.filter(
          (callback) => !this.dragCallbacks.includes(callback)
        );
      }
    }
  }
}));

const POLYGON_COORDINATES: [number, number][] = [
  [-43.9, -19.9],
  [-43.8, -19.9],
  [-43.8, -19.8],
  [-43.9, -19.9]
];

const POLYGON: GeoJsonGeometry = {
  type: "Polygon",
  coordinates: [POLYGON_COORDINATES]
};

beforeEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  maplibreMock.dragEndCallbacks.length = 0;
  maplibreMock.markerOptions.length = 0;
  maplibreMock.draggedLngLat = { lng: 0, lat: 0 };
  maplibreMock.sources.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  maplibreMock.dragEndCallbacks.length = 0;
  maplibreMock.markerOptions.length = 0;
  maplibreMock.draggedLngLat = { lng: 0, lat: 0 };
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

  it("carrega geometria inicial e permite remover um vértice", () => {
    const onChange = vi.fn();
    render(
      <MapCanvas
        properties={[]}
        editable
        initialGeometry={POLYGON}
        onPolygonChange={onChange}
      />
    );

    expect(onChange).toHaveBeenCalledWith(POLYGON_COORDINATES.slice(0, 3));
    expect(screen.getByText("3 vértices")).toBeTruthy();
    expect(maplibreMock.markerOptions).toEqual([
      { draggable: true },
      { draggable: true },
      { draggable: true }
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Remover vértice 2" }));

    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenCalledWith(expect.arrayContaining([POLYGON_COORDINATES[0]]));
    expect(onChange).toHaveBeenLastCalledWith([POLYGON_COORDINATES[0], POLYGON_COORDINATES[2]]);
    expect(maplibreMock.mapRemove).not.toHaveBeenCalled();
  });

  it("arrastar um vértice atualiza a geometria sem recriar o mapa", () => {
    const onChange = vi.fn();
    maplibreMock.draggedLngLat = { lng: -43.7, lat: -19.7 };
    render(
      <MapCanvas
        properties={[]}
        editable
        initialGeometry={POLYGON}
        onPolygonChange={onChange}
      />
    );

    act(() => {
      maplibreMock.dragEndCallbacks[1]();
    });

    expect(onChange).toHaveBeenCalledWith([
      POLYGON_COORDINATES[0],
      [-43.7, -19.7],
      POLYGON_COORDINATES[2]
    ]);
    expect(maplibreMock.markerOptions[0]).toEqual({ draggable: true });
    expect(maplibreMock.mapRemove).not.toHaveBeenCalled();
  });

  it("desfaz a última edição de vértice", () => {
    const onChange = vi.fn();
    render(
      <MapCanvas
        properties={[]}
        editable
        initialGeometry={POLYGON}
        onPolygonChange={onChange}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Remover vértice 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));

    expect(onChange).toHaveBeenLastCalledWith(POLYGON_COORDINATES.slice(0, 3));
  });

  it("não notifica novamente quando um callback inline é trocado", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<MapCanvas properties={[]} onPolygonChange={first} />);

    rerender(<MapCanvas properties={[]} onPolygonChange={second} />);

    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
  });

  it("descarta os callbacks de dragend dos marcadores removidos", () => {
    render(
      <MapCanvas properties={[]} editable initialGeometry={POLYGON} onPolygonChange={vi.fn()} />
    );

    expect(maplibreMock.dragEndCallbacks).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: "Remover vértice 2" }));

    expect(maplibreMock.dragEndCallbacks).toHaveLength(2);
  });

  it("ignora vértice consecutivo idêntico", () => {
    const onChange = vi.fn();
    render(<MapCanvas properties={[]} onPolygonChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    for (let index = 0; index < 2; index += 1) {
      act(() => {
        maplibreMock.clickCallbacks.at(-1)?.({
          lngLat: { lng: -43.9, lat: -19.9 }
        });
      });
    }

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.getByText("1 vértices")).toBeTruthy();
  });
});
