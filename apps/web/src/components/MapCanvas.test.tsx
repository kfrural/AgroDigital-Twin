import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GeocodeResult } from "@/lib/geocode";
import type { GeoJsonGeometry, Property } from "@/types/api";
import MapCanvas from "./MapCanvas";

const maplibreMock = vi.hoisted(() => ({
  clickCallbacks: [] as Array<(event: { lngLat: { lng: number; lat: number } }) => void>,
  dragEndCallbacks: [] as Array<() => void>,
  constructorCount: 0,
  sources: new Map<string, { setData: ReturnType<typeof vi.fn> }>(),
  markers: [] as Array<{ options: { draggable?: boolean }; lngLat: [number, number] | null }>,
  draggedLngLat: { lng: 0, lat: 0 },
  flyTo: vi.fn(),
  mapRemove: vi.fn()
}));

vi.mock("maplibre-gl", () => ({
  default: {
    Map: class {
      constructor() {
        maplibreMock.constructorCount += 1;
      }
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
      options: { draggable?: boolean };
      lngLat: [number, number] | null = null;

      constructor(options: { draggable?: boolean } = {}) {
        this.options = options;
        maplibreMock.markers.push(this);
      }
      setLngLat(coordinates: [number, number]) {
        this.lngLat = coordinates;
        return this;
      }
      addTo() {
        return this;
      }
      on(event: string, callback: () => void) {
        if (event === "dragend") {
          this.dragCallbacks.push(callback);
          maplibreMock.dragEndCallbacks.push(callback);
        }
        return this;
      }
      getLngLat() {
        return maplibreMock.draggedLngLat;
      }
      remove() {
        maplibreMock.dragEndCallbacks = maplibreMock.dragEndCallbacks.filter(
          (callback) => !this.dragCallbacks.includes(callback)
        );
      }
    }
  }
}));

const POINTS: [number, number][] = [
  [-43.9, -19.9],
  [-43.8, -19.9],
  [-43.8, -19.8]
];

const POLYGON: GeoJsonGeometry = {
  type: "Polygon",
  coordinates: [[...POINTS, POINTS[0]]]
};

const DUPLICATE_POLYGON: GeoJsonGeometry = {
  type: "Polygon",
  coordinates: [[POINTS[0], POINTS[0], POINTS[1], POINTS[2], POINTS[0]]]
};

const FOCUS_LOCATION: GeocodeResult = {
  id: "1",
  label: "Belo Horizonte",
  latitude: -19.9,
  longitude: -43.9,
  source: "OpenStreetMap Nominatim"
};

function propertyFixture(): Property {
  return {
    id: "p1",
    owner_id: "u1",
    name: "Fazenda Serra",
    geometry: POLYGON,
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

type ControlledMapProps = {
  onDraftChange: (points: [number, number][]) => void;
  editable?: boolean;
  initialGeometry?: GeoJsonGeometry;
};

function ControlledMap({ onDraftChange, editable, initialGeometry }: ControlledMapProps) {
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);
  const handleDraftChange = (points: [number, number][]) => {
    onDraftChange(points);
    setDraftPoints(points);
  };

  return (
    <MapCanvas
      properties={[]}
      draftPoints={draftPoints}
      editable={editable}
      initialGeometry={initialGeometry}
      onDraftChange={handleDraftChange}
    />
  );
}

function clickPoint(longitude: number, latitude: number) {
  act(() => {
    maplibreMock.clickCallbacks.at(-1)?.({
      lngLat: { lng: longitude, lat: latitude }
    });
  });
}

function beginDrawing() {
  fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
}

beforeEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  maplibreMock.dragEndCallbacks.length = 0;
  maplibreMock.constructorCount = 0;
  maplibreMock.sources.clear();
  maplibreMock.markers.length = 0;
  maplibreMock.draggedLngLat = { lng: 0, lat: 0 };
  vi.clearAllMocks();
});

afterEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  maplibreMock.dragEndCallbacks.length = 0;
  maplibreMock.sources.clear();
  maplibreMock.markers.length = 0;
  vi.clearAllMocks();
});

describe("MapCanvas", () => {
  it("conta as propriedades e publica a mesma lista como GeoJSON", () => {
    const property = propertyFixture();
    render(
      <MapCanvas
        properties={[property]}
        draftPoints={[]}
        onDraftChange={vi.fn()}
      />
    );

    expect(screen.getByTestId("map-property-count").textContent).toBe("1");
    expect(
      screen.getByTestId("map-property-count").parentElement?.textContent
    ).toContain("da página carregada (até 100)");
    expect(maplibreMock.sources.get("properties")?.setData).toHaveBeenLastCalledWith({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          id: "p1",
          properties: { id: "p1", name: "Fazenda Serra", municipality: "Santa Bárbara" },
          geometry: POLYGON
        }
      ]
    });
  });

  it("notifica vértices sem o ponto de fechamento e desenha o rascunho", () => {
    const onDraftChange = vi.fn();
    render(<ControlledMap onDraftChange={onDraftChange} />);

    beginDrawing();
    for (const point of POINTS) {
      clickPoint(point[0], point[1]);
    }

    expect(onDraftChange).toHaveBeenLastCalledWith(POINTS);
    expect(screen.getByText("3 vértices")).toBeTruthy();
    const draftFeatures = maplibreMock.sources.get("draft")?.setData.mock
      .calls.at(-1)?.[0] as GeoJSON.FeatureCollection;
    expect(draftFeatures.features.some((feature) => feature.geometry.type === "Point")).toBe(
      true
    );
    expect(draftFeatures.features).toContainEqual({
      type: "Feature",
      id: "draft-polygon",
      properties: {},
      geometry: { type: "Polygon", coordinates: [[...POINTS, POINTS[0]]] }
    });
  });

  it("ignora vértice consecutivo idêntico", () => {
    const onDraftChange = vi.fn();
    render(<ControlledMap onDraftChange={onDraftChange} />);

    beginDrawing();
    clickPoint(-43.9, -19.9);
    clickPoint(-43.9, -19.9);

    expect(onDraftChange).toHaveBeenCalledTimes(1);
    expect(onDraftChange).toHaveBeenCalledWith([[-43.9, -19.9]]);
  });

  it("remove vértice consecutivo idêntico ao arrastar sobre o vizinho", () => {
    const onDraftChange = vi.fn();
    render(
      <ControlledMap
        onDraftChange={onDraftChange}
        editable
        initialGeometry={POLYGON}
      />
    );

    expect(onDraftChange).toHaveBeenLastCalledWith(POINTS);
    maplibreMock.draggedLngLat = { lng: POINTS[1][0], lat: POINTS[1][1] };
    act(() => {
      maplibreMock.dragEndCallbacks[0]?.();
    });

    expect(onDraftChange).toHaveBeenLastCalledWith([POINTS[1], POINTS[2]]);
  });

  it("remove vértice consecutivo idêntico ao excluir um marcador", () => {
    const onDraftChange = vi.fn();
    render(
      <MapCanvas
        properties={[]}
        draftPoints={[POINTS[0], POINTS[1], POINTS[1], POINTS[2]]}
        editable
        onDraftChange={onDraftChange}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Remover vértice 1" }));

    expect(onDraftChange).toHaveBeenLastCalledWith([POINTS[1], POINTS[2]]);
  });

  it("remove vértice consecutivo idêntico da geometria inicial", () => {
    const onDraftChange = vi.fn();
    render(
      <ControlledMap
        onDraftChange={onDraftChange}
        editable
        initialGeometry={DUPLICATE_POLYGON}
      />
    );

    expect(onDraftChange).toHaveBeenCalledWith(POINTS);
    expect(maplibreMock.markers).toHaveLength(3);
  });

  it("mantém uma única instância do mapa ao trocar propriedades e modo", () => {
    const { rerender } = render(
      <MapCanvas properties={[]} draftPoints={[]} onDraftChange={vi.fn()} />
    );

    rerender(
      <MapCanvas
        properties={[propertyFixture()]}
        draftPoints={[]}
        editable
        initialGeometry={POLYGON}
        onDraftChange={vi.fn()}
      />
    );

    expect(maplibreMock.constructorCount).toBe(1);
    expect(maplibreMock.mapRemove).not.toHaveBeenCalled();
  });

  it("carrega geometria inicial no modo editável sem repetir o ponto de fechamento", () => {
    const onDraftChange = vi.fn();
    render(
      <ControlledMap
        onDraftChange={onDraftChange}
        editable
        initialGeometry={POLYGON}
      />
    );

    expect(onDraftChange).toHaveBeenCalledWith(POINTS);
    expect(maplibreMock.markers).toHaveLength(3);
    expect(maplibreMock.markers.every((marker) => marker.options.draggable === true)).toBe(true);
    expect(screen.getByRole("button", { name: "Remover vértice 2" })).toBeTruthy();
  });

  it("centraliza o mapa e marca a localização selecionada", () => {
    render(
      <MapCanvas
        properties={[]}
        draftPoints={[]}
        focusLocation={FOCUS_LOCATION}
        onDraftChange={vi.fn()}
      />
    );

    expect(maplibreMock.flyTo).toHaveBeenCalledWith({
      center: [-43.9, -19.9],
      zoom: 14
    });
    expect(maplibreMock.markers.at(-1)?.lngLat).toEqual([-43.9, -19.9]);
  });
});
