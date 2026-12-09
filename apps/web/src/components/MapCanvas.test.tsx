import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GeocodeResult } from "@/lib/geocode";
import {
  DEFAULT_SATELLITE_TILE_URL,
  SATELLITE_ATTRIBUTION,
  SATELLITE_LAYER_ID,
  SATELLITE_SOURCE_ID
} from "@/lib/mapConfig";
import type { GeoJsonGeometry, Property, TerritoryElement } from "@/types/api";
import MapCanvas from "./MapCanvas";

const maplibreMock = vi.hoisted(() => ({
  clickCallbacks: [] as Array<(event: { lngLat: { lng: number; lat: number }; point?: { x: number; y: number } }) => void>,
  dragEndCallbacks: [] as Array<() => void>,
  loadCallbacks: [] as Array<() => void>,
  deferLoad: false,
  constructorCount: 0,
  sources: new Map<string, { setData: ReturnType<typeof vi.fn> }>(),
  markers: [] as Array<{ options: { draggable?: boolean }; lngLat: [number, number] | null }>,
  draggedLngLat: { lng: 0, lat: 0 },
  queriedFeatures: [] as Array<{ properties?: Record<string, unknown> }>,
  addSource: vi.fn(),
  addLayer: vi.fn(),
  getLayer: vi.fn(() => true),
  getStyle: vi.fn(() => ({
    layers: [
      { id: "custom-base", layout: { visibility: "visible" } },
      { id: "custom-labels", layout: { visibility: "none" } }
    ]
  })),
  setLayoutProperty: vi.fn(),
  fitBounds: vi.fn(),
  flyTo: vi.fn(),
  zoomIn: vi.fn(),
  zoomOut: vi.fn(),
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
          maplibreMock.loadCallbacks.push(callback as () => void);
          if (!maplibreMock.deferLoad) {
            (callback as () => void)();
          }
        }
        if (event === "click") {
          maplibreMock.clickCallbacks.push(
            callback as (event: { lngLat: { lng: number; lat: number } }) => void
          );
        }
      }
      addControl() {}
      addSource(id: string, spec: unknown) {
        maplibreMock.addSource(id, spec);
        maplibreMock.sources.set(id, { setData: vi.fn() });
      }
      addLayer = maplibreMock.addLayer;
      getLayer = maplibreMock.getLayer;
      getStyle = maplibreMock.getStyle;
      getSource(id: string) {
        return maplibreMock.sources.get(id);
      }
      remove = maplibreMock.mapRemove;
      off() {}
      fitBounds = maplibreMock.fitBounds;
      flyTo = maplibreMock.flyTo;
      zoomIn = maplibreMock.zoomIn;
      zoomOut = maplibreMock.zoomOut;
      setLayoutProperty = maplibreMock.setLayoutProperty;
      queryRenderedFeatures() {
        return maplibreMock.queriedFeatures;
      }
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

function elementFixture(): TerritoryElement {
  return {
    id: "e1",
    property_id: "p1",
    source_id: null,
    category: "casa",
    name: "Casa principal",
    geometry: { type: "Point", coordinates: [-43.9, -19.9] },
    attributes: {},
    confidence: null,
    detection_method: "manual",
    observed_at: null,
    validation_status: "validated",
    created_at: "2026-11-28T00:00:00Z"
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
  maplibreMock.loadCallbacks.length = 0;
  maplibreMock.deferLoad = false;
  maplibreMock.constructorCount = 0;
  maplibreMock.sources.clear();
  maplibreMock.markers.length = 0;
  maplibreMock.draggedLngLat = { lng: 0, lat: 0 };
  maplibreMock.queriedFeatures = [];
  vi.clearAllMocks();
});

afterEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  maplibreMock.dragEndCallbacks.length = 0;
  maplibreMock.loadCallbacks.length = 0;
  maplibreMock.deferLoad = false;
  maplibreMock.sources.clear();
  maplibreMock.markers.length = 0;
  maplibreMock.queriedFeatures = [];
  vi.clearAllMocks();
});

describe("MapCanvas", () => {
  it("oferece zoom com nomes acessíveis", () => {
    render(<MapCanvas properties={[]} />);

    const zoom = screen.getByRole("group", { name: "Nível de zoom" });
    fireEvent.click(within(zoom).getByRole("button", { name: "Aproximar mapa" }));
    fireEvent.click(within(zoom).getByRole("button", { name: "Afastar mapa" }));

    expect(maplibreMock.zoomIn).toHaveBeenCalledTimes(1);
    expect(maplibreMock.zoomOut).toHaveBeenCalledTimes(1);
  });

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

  it("enquadra o mapa nas propriedades carregadas", () => {
    render(<MapCanvas properties={[propertyFixture()]} />);

    expect(maplibreMock.fitBounds).toHaveBeenCalledWith(
      [
        [-43.9, -19.9],
        [-43.8, -19.8]
      ],
      expect.objectContaining({ padding: 48, maxZoom: 16 })
    );
  });

  it("prioriza o foco de geocodificação em vez do enquadramento", () => {
    render(
      <MapCanvas properties={[propertyFixture()]} focusLocation={FOCUS_LOCATION} />
    );

    expect(maplibreMock.flyTo).toHaveBeenCalledWith({
      center: [FOCUS_LOCATION.longitude, FOCUS_LOCATION.latitude],
      zoom: 14
    });
    expect(maplibreMock.fitBounds).not.toHaveBeenCalled();
  });

  it("enquadra todas as propriedades visíveis", () => {
    const secondProperty: Property = {
      ...propertyFixture(),
      id: "p2",
      name: "Sítio Norte",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-43.7, -19.7],
            [-43.6, -19.7],
            [-43.6, -19.6],
            [-43.7, -19.6],
            [-43.7, -19.7]
          ]
        ]
      }
    };

    render(<MapCanvas properties={[propertyFixture(), secondProperty]} />);

    expect(maplibreMock.fitBounds).toHaveBeenCalledWith(
      [
        [-43.9, -19.9],
        [-43.6, -19.6]
      ],
      expect.objectContaining({ padding: 48 })
    );
  });

  it("desenha elementos cadastrados como source GeoJSON", () => {
    render(<MapCanvas properties={[]} elements={[elementFixture()]} />);

    expect(maplibreMock.sources.get("elements")?.setData).toHaveBeenCalledWith({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          id: "e1",
          properties: {
            id: "e1",
            category: "casa",
            name: "Casa principal",
            validation_status: "validated"
          },
          geometry: { type: "Point", coordinates: [-43.9, -19.9] }
        }
      ]
    });
    expect(maplibreMock.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "elements-circle",
        type: "circle",
        source: "elements"
      })
    );
  });

  it("atualiza a source de elementos quando a lista muda", () => {
    const { rerender } = render(<MapCanvas properties={[]} elements={[]} />);
    const elementsSetData = maplibreMock.sources.get("elements")?.setData;
    elementsSetData?.mockClear();

    rerender(<MapCanvas properties={[]} elements={[elementFixture()]} />);

    expect(elementsSetData).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "FeatureCollection",
        features: [expect.objectContaining({ properties: expect.objectContaining({ category: "casa" }) })]
      })
    );
  });

  it("exibe legenda por categoria e detalhe ao clicar em um elemento", () => {
    maplibreMock.queriedFeatures = [
      {
        properties: {
          id: "e1",
          category: "casa",
          name: "Casa principal",
          validation_status: "validated"
        }
      }
    ];
    render(<MapCanvas properties={[]} elements={[elementFixture()]} />);

    expect(screen.getByLabelText("Filtrar camadas no mapa")).toBeTruthy();
    expect(screen.getByText("Casa (1)")).toBeTruthy();

    act(() => {
      maplibreMock.clickCallbacks.at(-1)?.({
        lngLat: { lng: -43.9, lat: -19.9 },
        point: { x: 10, y: 10 }
      });
    });

    const callout = screen.getByLabelText("Elemento selecionado no mapa");
    expect(callout.textContent).toContain("Casa principal");
    expect(callout.textContent).toContain("Validado");

    fireEvent.click(screen.getByRole("button", { name: "Fechar detalhes do elemento" }));
    expect(screen.queryByLabelText("Elemento selecionado no mapa")).toBeNull();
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

  it("adiciona a camada de satélite abaixo da base e oculta por padrão", () => {
    render(<MapCanvas properties={[]} />);

    expect(maplibreMock.addSource).toHaveBeenCalledWith(SATELLITE_SOURCE_ID, {
      type: "raster",
      tiles: [DEFAULT_SATELLITE_TILE_URL],
      tileSize: 256,
      attribution: SATELLITE_ATTRIBUTION
    });
    expect(maplibreMock.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: SATELLITE_LAYER_ID,
        source: SATELLITE_SOURCE_ID,
        layout: { visibility: "none" }
      }),
      "custom-base"
    );
  });

  it("alterna ruas e satélite sem recriar o mapa ou alterar overlays", () => {
    render(<MapCanvas properties={[]} focusLocation={FOCUS_LOCATION} />);
    const propertiesSetData = maplibreMock.sources.get("properties")?.setData;
    propertiesSetData?.mockClear();
    maplibreMock.setLayoutProperty.mockClear();
    const markerCount = maplibreMock.markers.length;

    fireEvent.click(screen.getByRole("button", { name: "Satélite" }));

    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith(
      SATELLITE_LAYER_ID,
      "visibility",
      "visible"
    );
    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith(
      "custom-base",
      "visibility",
      "none"
    );
    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith(
      "custom-labels",
      "visibility",
      "none"
    );
    expect(maplibreMock.mapRemove).not.toHaveBeenCalled();
    expect(maplibreMock.markers).toHaveLength(markerCount);
    expect(propertiesSetData).not.toHaveBeenCalled();

    maplibreMock.setLayoutProperty.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Ruas" }));

    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith(
      SATELLITE_LAYER_ID,
      "visibility",
      "none"
    );
    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith(
      "custom-base",
      "visibility",
      "visible"
    );
    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith(
      "custom-labels",
      "visibility",
      "none"
    );
  });

  it("aplica o satélite escolhido antes do carregamento do estilo", () => {
    maplibreMock.deferLoad = true;
    render(<MapCanvas properties={[]} />);

    fireEvent.click(screen.getByRole("button", { name: "Satélite" }));
    act(() => {
      maplibreMock.loadCallbacks[0]();
    });

    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith(
      SATELLITE_LAYER_ID,
      "visibility",
      "visible"
    );
    expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith(
      "custom-base",
      "visibility",
      "none"
    );
  });

  it("emite geometria de ponto no modo de seleção de elemento", () => {
    const onGeometryChange = vi.fn();
    render(
      <MapCanvas
        properties={[]}
        selectionMode="point"
        onGeometryChange={onGeometryChange}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Selecionar ponto" }));
    clickPoint(-43.95, -19.95);

    expect(onGeometryChange).toHaveBeenLastCalledWith({
      type: "Point",
      coordinates: [-43.95, -19.95]
    });
  });

  it("emite geometria de área após três pontos no modo de seleção", () => {
    const onGeometryChange = vi.fn();
    render(
      <MapCanvas
        properties={[]}
        selectionMode="polygon"
        onGeometryChange={onGeometryChange}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Selecionar área" }));
    POINTS.forEach(([longitude, latitude]) => clickPoint(longitude, latitude));

    expect(onGeometryChange).toHaveBeenLastCalledWith(POLYGON);
  });
});
