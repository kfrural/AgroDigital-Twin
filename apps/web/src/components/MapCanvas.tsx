import { useCallback, useEffect, useRef, useState } from "react";
import maplibregl, {
  type GeoJSONSource,
  type LngLatLike,
  type Map,
  type Marker
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeocodeResult } from "@/lib/geocode";
import {
  elementCategories,
  elementCategoryColors,
  findElementCategory
} from "@/lib/elementCategories";
import { validationLabel } from "@/lib/formatters";
import {
  getMapStyle,
  getSatelliteTileUrl,
  INITIAL_CENTER,
  INITIAL_ZOOM,
  SATELLITE_ATTRIBUTION,
  SATELLITE_LAYER_ID,
  SATELLITE_SOURCE_ID,
  type BaseLayerMode
} from "@/lib/mapConfig";
import type { GeoJsonGeometry, Property, TerritoryElement, TerrainSnapshot } from "@/types/api";

export type ElementSelectionMode = "point" | "polygon" | "line";

export type MapOverlay = {
  id: string;
  label: string;
  data: GeoJSON.FeatureCollection;
  color: string;
};

export type MapCanvasProps = {
  properties: Property[];
  elements?: TerritoryElement[];
  overlays?: MapOverlay[];
  draftPoints?: [number, number][];
  editable?: boolean;
  initialGeometry?: GeoJsonGeometry;
  focusLocation?: GeocodeResult | null;
  selectionMode?: ElementSelectionMode;
  selectedGeometry?: GeoJsonGeometry | null;
  selectedElementId?: string | null;
  pickableElementIds?: string[] | null;
  onDraftChange?: (points: [number, number][]) => void;
  onPolygonChange?: (points: [number, number][]) => void;
  onGeometryChange?: (geometry: GeoJsonGeometry | null) => void;
  onSelectedElementIdChange?: (elementId: string | null) => void;
  onElementPick?: (element: TerritoryElement) => void;
  terrain?: TerrainSnapshot | null;
};

const EMPTY_POINTS: [number, number][] = [];
const EMPTY_ELEMENTS: TerritoryElement[] = [];
const EMPTY_OVERLAYS: MapOverlay[] = [];

const elementCategoryMatches: string[] = Object.entries(elementCategoryColors).flatMap(
  ([category, color]) => [category, color]
);

const elementCategoryColor = [
  "match",
  ["get", "category"],
  ...elementCategoryMatches,
  elementCategoryColors.casa
] as unknown as maplibregl.ExpressionSpecification;

type BaseLayerState = {
  id: string;
  visibility: string;
};

function applyBaseLayerVisibility(
  map: Map,
  mode: BaseLayerMode,
  baseLayers: BaseLayerState[]
): void {
  const satelliteVisible = mode === "satellite";
  map.setLayoutProperty(SATELLITE_LAYER_ID, "visibility", satelliteVisible ? "visible" : "none");

  baseLayers.forEach(({ id, visibility }) => {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, "visibility", satelliteVisible ? "none" : visibility);
    }
  });
}

const EMPTY_FEATURE_COLLECTION: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: []
};

function polygonExteriorPoints(geometry: GeoJsonGeometry | undefined): [number, number][] {
  if (geometry?.type !== "Polygon") {
    return [];
  }

  const exteriorRing = (geometry.coordinates as [number, number][][])[0] ?? [];
  const points = exteriorRing.map(
    ([longitude, latitude]) => [longitude, latitude] as [number, number]
  );
  const first = points[0];
  const last = points[points.length - 1];

  if (first && last && first[0] === last[0] && first[1] === last[1]) {
    points.pop();
  }

  return points;
}

function propertiesToFeatureCollection(properties: Property[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: properties.map((property) => ({
      type: "Feature",
      id: property.id,
      properties: {
        id: property.id,
        name: property.name,
        municipality: property.municipality
      },
      geometry: property.geometry as GeoJSON.Geometry
    }))
  };
}

type MapBounds = [[number, number], [number, number]];

function visitCoordinates(
  value: unknown,
  visit: (point: [number, number]) => void
): void {
  if (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number"
  ) {
    visit([value[0], value[1]]);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => visitCoordinates(item, visit));
  }
}

function boundsFromGeometries(
  geometries: GeoJsonGeometry[]
): MapBounds | null {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const geometry of geometries) {
    visitCoordinates(geometry.coordinates, ([longitude, latitude]) => {
      west = Math.min(west, longitude);
      south = Math.min(south, latitude);
      east = Math.max(east, longitude);
      north = Math.max(north, latitude);
    });
  }
  if (!Number.isFinite(west) || !Number.isFinite(south)) {
    return null;
  }
  return [
    [west, south],
    [east, north]
  ];
}

function elementsToFeatureCollection(elements: TerritoryElement[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: elements.map((element) => ({
      type: "Feature",
      id: element.id,
      properties: {
        id: element.id,
        category: element.category,
        name: element.name,
        validation_status: element.validation_status
      },
      geometry: element.geometry as GeoJSON.Geometry
    }))
  };
}

function hasSameCoordinates(
  first: [number, number],
  second: [number, number]
): boolean {
  return first[0] === second[0] && first[1] === second[1];
}

function removeConsecutiveDuplicates(points: [number, number][]): [number, number][] {
  return points.filter(
    (point, index) => index === 0 || !hasSameCoordinates(points[index - 1], point)
  );
}

function areSamePoints(
  first: [number, number][],
  second: [number, number][]
): boolean {
  return (
    first.length === second.length &&
    first.every((point, index) => hasSameCoordinates(point, second[index]))
  );
}

function draftToFeatureCollection(points: [number, number][]): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = points.map((point, index) => ({
    type: "Feature",
    id: `draft-point-${index}`,
    properties: { index },
    geometry: { type: "Point", coordinates: point }
  }));

  if (points.length > 1) {
    features.push({
      type: "Feature",
      id: "draft-line",
      properties: {},
      geometry: { type: "LineString", coordinates: points }
    });
  }

  if (points.length > 2) {
    features.push({
      type: "Feature",
      id: "draft-polygon",
      properties: {},
      geometry: { type: "Polygon", coordinates: [[...points, points[0]]] }
    });
  }

  return { type: "FeatureCollection", features };
}

function selectionToFeatureCollection(
  geometry: GeoJsonGeometry | null,
  points: [number, number][],
  mode: ElementSelectionMode
): GeoJSON.FeatureCollection {
  if (!geometry) {
    if (mode === "polygon") return draftToFeatureCollection(points);
    if (mode === "line" && points.length > 0) {
      const features: GeoJSON.Feature[] = points.map((point, index) => ({
        type: "Feature",
        id: `selection-point-${index}`,
        properties: { index },
        geometry: { type: "Point", coordinates: point }
      }));
      if (points.length > 1) {
        features.push({
          type: "Feature",
          id: "selection-line",
          properties: {},
          geometry: { type: "LineString", coordinates: points }
        });
      }
      return { type: "FeatureCollection", features };
    }
    return EMPTY_FEATURE_COLLECTION;
  }

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        id: "selected-element",
        properties: {},
        geometry: geometry as GeoJSON.Geometry
      }
    ]
  };
}

export default function MapCanvas(props: MapCanvasProps & { terrain?: TerrainSnapshot | null }) {
  const {
    properties,
    elements = EMPTY_ELEMENTS,
    overlays = EMPTY_OVERLAYS,
    draftPoints,
    editable = false,
    initialGeometry,
    focusLocation,
    selectionMode,
    selectedGeometry,
    pickableElementIds = null,
    onDraftChange,
    onPolygonChange,
    onGeometryChange,
    onSelectedElementIdChange,
    onElementPick
  } = props;
  const { terrain } = props;
  const [internalPoints, setInternalPoints] = useState<[number, number][]>(EMPTY_POINTS);
  const [selectionPoints, setSelectionPoints] = useState<[number, number][]>(EMPTY_POINTS);
  const currentPoints = draftPoints ?? internalPoints;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const propertiesRef = useRef(properties);
  const elementsRef = useRef(elements);
  const draftPointsRef = useRef(currentPoints);
  const selectionPointsRef = useRef(selectionPoints);
  const onDraftChangeRef = useRef(onDraftChange);
  const onPolygonChangeRef = useRef(onPolygonChange);
  const onGeometryChangeRef = useRef(onGeometryChange);
  const onSelectedElementIdChangeRef = useRef(onSelectedElementIdChange);
  const onElementPickRef = useRef(onElementPick);
  const historyRef = useRef<[number, number][][]>([]);
  const initializedGeometryRef = useRef<GeoJsonGeometry | undefined>(undefined);
  const baseLayersRef = useRef<BaseLayerState[]>([]);
  const baseLayerModeRef = useRef<BaseLayerMode>("streets");
  const mapLoadedRef = useRef(false);
  const lastFitKeyRef = useRef<string | null>(null);
  const [baseLayer, setBaseLayer] = useState<BaseLayerMode>("streets");
  const [mapReady, setMapReady] = useState(false);
  const [drawingEnabled, setDrawingEnabled] = useState(false);
  const [visibleCategories, setVisibleCategories] = useState<string[] | null>(null);
  const [inspectedElement, setInspectedElement] = useState<{
    id: string;
    name: string;
    categoryLabel: string;
    validationStatus: string;
  } | null>(null);

  useEffect(() => {
    draftPointsRef.current = currentPoints;
  }, [currentPoints]);

  useEffect(() => {
    selectionPointsRef.current = selectionPoints;
  }, [selectionPoints]);

  useEffect(() => {
    onDraftChangeRef.current = onDraftChange;
    onPolygonChangeRef.current = onPolygonChange;
    onGeometryChangeRef.current = onGeometryChange;
    onSelectedElementIdChangeRef.current = onSelectedElementIdChange;
    onElementPickRef.current = onElementPick;
  }, [onDraftChange, onPolygonChange, onGeometryChange, onSelectedElementIdChange, onElementPick]);

  const notifyDraftChange = useCallback(
    (nextPoints: [number, number][]) => {
      if (draftPoints === undefined) {
        setInternalPoints(nextPoints);
      }
      onDraftChangeRef.current?.(nextPoints);
      onPolygonChangeRef.current?.(nextPoints);
    },
    [draftPoints]
  );

  const commitDraft = useCallback(
    (nextPoints: [number, number][]) => {
      const points = removeConsecutiveDuplicates(nextPoints);
      const currentPoints = draftPointsRef.current;
      if (areSamePoints(currentPoints, points)) {
        return;
      }
      historyRef.current.push(
        currentPoints.map((point) => [point[0], point[1]] as [number, number])
      );
      draftPointsRef.current = points;
      notifyDraftChange(points);
    },
    [notifyDraftChange]
  );

  useEffect(() => {
    if (!editable || !initialGeometry || initializedGeometryRef.current === initialGeometry) {
      return;
    }

    initializedGeometryRef.current = initialGeometry;
    historyRef.current = [];
    const points = polygonExteriorPoints(initialGeometry);
    commitDraft(points);
    historyRef.current = [];
  }, [editable, initialGeometry, commitDraft]);

  useEffect(() => {
    propertiesRef.current = properties;
  }, [properties]);

  useEffect(() => {
    elementsRef.current = elements;
  }, [elements]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: getMapStyle(),
      center: INITIAL_CENTER as LngLatLike,
      zoom: INITIAL_ZOOM
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    map.on("load", () => {
      const baseLayers = map.getStyle().layers.map((layer) => ({
        id: layer.id,
        visibility: layer.layout?.visibility ?? "visible"
      }));
      baseLayersRef.current = baseLayers;

      map.addSource(SATELLITE_SOURCE_ID, {
        type: "raster",
        tiles: [getSatelliteTileUrl()],
        tileSize: 256,
        attribution: SATELLITE_ATTRIBUTION
      });
      map.addLayer(
        {
          id: SATELLITE_LAYER_ID,
          type: "raster",
          source: SATELLITE_SOURCE_ID,
          layout: { visibility: "none" }
        },
        baseLayers[0]?.id
      );

      map.addSource("properties", {
        type: "geojson",
        data: propertiesToFeatureCollection(propertiesRef.current)
      });
      map.addLayer({
        id: "properties-fill",
        type: "fill",
        source: "properties",
        paint: { "fill-color": "#5f8f68", "fill-opacity": 0.28 }
      });
      map.addLayer({
        id: "properties-line",
        type: "line",
        source: "properties",
        paint: { "line-color": "#355b3e", "line-width": 2 }
      });

      map.addSource("elements", {
        type: "geojson",
        data: elementsToFeatureCollection(elementsRef.current),
        promoteId: "id"
      });
      map.addLayer({
        id: "elements-fill",
        type: "fill",
        source: "elements",
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: {
          "fill-color": elementCategoryColor,
          "fill-opacity": 0.35
        }
      });
      map.addLayer({
        id: "elements-line",
        type: "line",
        source: "elements",
        filter: [
          "any",
          ["==", ["geometry-type"], "Polygon"],
          ["==", ["geometry-type"], "LineString"]
        ],
        paint: {
          "line-color": elementCategoryColor,
          "line-width": 2
        }
      });
      map.addLayer({
        id: "elements-circle",
        type: "circle",
        source: "elements",
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 8,
          "circle-color": elementCategoryColor,
          "circle-stroke-color": "#F7F7F0",
          "circle-stroke-width": 2
        }
      });

      map.addSource("draft", { type: "geojson", data: EMPTY_FEATURE_COLLECTION });
      map.addLayer({
        id: "draft-fill",
        type: "fill",
        source: "draft",
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "fill-color": "#d88c2b", "fill-opacity": 0.2 }
      });
      map.addLayer({
        id: "draft-line",
        type: "line",
        source: "draft",
        filter: ["==", ["geometry-type"], "LineString"],
        paint: { "line-color": "#d88c2b", "line-width": 2 }
      });
      map.addLayer({
        id: "draft-points",
        type: "circle",
        source: "draft",
        filter: ["==", ["geometry-type"], "Point"],
        paint: { "circle-radius": 5, "circle-color": "#b86507" }
      });

      map.addSource("element-selection", {
        type: "geojson",
        data: EMPTY_FEATURE_COLLECTION
      });
      map.addLayer({
        id: "element-selection-fill",
        type: "fill",
        source: "element-selection",
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "fill-color": "#2e5d43", "fill-opacity": 0.25 }
      });
      map.addLayer({
        id: "element-selection-line",
        type: "line",
        source: "element-selection",
        filter: ["==", ["geometry-type"], "LineString"],
        paint: { "line-color": "#2e5d43", "line-width": 3 }
      });
      map.addLayer({
        id: "element-selection-point",
        type: "circle",
        source: "element-selection",
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 7,
          "circle-color": "#c08a2e",
          "circle-stroke-color": "#f7f7f0",
          "circle-stroke-width": 2
        }
      });

      map.addSource("selected-element", { type: "geojson", data: EMPTY_FEATURE_COLLECTION });
      map.addLayer({
        id: "selected-element-fill",
        type: "fill",
        source: "selected-element",
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "fill-color": "#f59e0b", "fill-opacity": 0.28 }
      });
      map.addLayer({
        id: "selected-element-line",
        type: "line",
        source: "selected-element",
        filter: ["any", ["==", ["geometry-type"], "Polygon"], ["==", ["geometry-type"], "LineString"]],
        paint: { "line-color": "#d97706", "line-width": 3 }
      });

      mapLoadedRef.current = true;
      setMapReady(true);
      applyBaseLayerVisibility(map, baseLayerModeRef.current, baseLayersRef.current);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const source = map.getSource("properties") as GeoJSONSource | undefined;
    if (source) {
      source.setData(propertiesToFeatureCollection(properties));
    }
  }, [properties]);

  const filteredElements = visibleCategories === null
    ? elements
    : elements.filter((element) => visibleCategories.includes(element.category));

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const source = map.getSource("elements") as GeoJSONSource | undefined;
    if (source) {
      source.setData(elementsToFeatureCollection(filteredElements));
    }
  }, [filteredElements]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) {
      return;
    }

    const terrainLayerIds = (map.getStyle().layers ?? [])
      .map((layer) => layer.id)
      .filter((id) => id.startsWith("terrain-"));
    terrainLayerIds.forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, "visibility", "none");
      }
    });

    overlays.forEach((overlay) => {
      const sourceId = `terrain-${overlay.id}`;
      const source = map.getSource(sourceId) as GeoJSONSource | undefined;
      if (source) {
        source.setData(overlay.data);
      } else {
        map.addSource(sourceId, { type: "geojson", data: overlay.data });
      }

      const showLayer = (id: string, layer: maplibregl.LayerSpecification) => {
        if (!map.getLayer(id)) {
          map.addLayer(layer);
          return;
        }
        map.setLayoutProperty(id, "visibility", "visible");
      };

      showLayer(`terrain-${overlay.id}-fill`, {
        id: `terrain-${overlay.id}-fill`,
        type: "fill",
        source: sourceId,
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "fill-color": overlay.color, "fill-opacity": 0.35 }
      });
      showLayer(`terrain-${overlay.id}-line`, {
        id: `terrain-${overlay.id}-line`,
        type: "line",
        source: sourceId,
        filter: [
          "any",
          ["==", ["geometry-type"], "Polygon"],
          ["==", ["geometry-type"], "LineString"]
        ],
        paint: { "line-color": overlay.color, "line-width": 2 }
      });
      showLayer(`terrain-${overlay.id}-circle`, {
        id: `terrain-${overlay.id}-circle`,
        type: "circle",
        source: sourceId,
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 7,
          "circle-color": overlay.color,
          "circle-stroke-color": "#F7F7F0",
          "circle-stroke-width": 2
        }
      });
    });
  }, [mapReady, overlays]);

  useEffect(() => {
    const map = mapRef.current;
    baseLayerModeRef.current = baseLayer;
    if (!map || !mapLoadedRef.current) {
      return;
    }

    applyBaseLayerVisibility(map, baseLayer, baseLayersRef.current);
  }, [baseLayer]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusLocation) {
      return;
    }

    const coordinates: [number, number] = [focusLocation.longitude, focusLocation.latitude];
    map.flyTo({ center: coordinates, zoom: 14 });
    markerRef.current = new maplibregl.Marker().setLngLat(coordinates).addTo(map);

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
    };
  }, [focusLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || focusLocation || properties.length === 0) {
      return;
    }

    const fitKey = JSON.stringify(
      properties.map((property) => [property.id, property.geometry])
    );
    if (lastFitKeyRef.current === fitKey) {
      return;
    }
    const bounds = boundsFromGeometries(
      properties.map((property) => property.geometry)
    );
    if (!bounds) {
      return;
    }

    lastFitKeyRef.current = fitKey;
    const fitBounds = (map as unknown as { fitBounds?: (b: [[number, number],[number,number]], o?: unknown) => void }).fitBounds;
    if (typeof fitBounds === "function") {
      fitBounds.call(map, bounds, { padding: 48, maxZoom: 16, duration: 0 });
    }
  }, [focusLocation, mapReady, properties]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const handleClick = (event: maplibregl.MapMouseEvent) => {
      const queryFeatures = (
        map as unknown as {
          queryRenderedFeatures?: (
            point: unknown,
            options?: { layers?: string[] }
          ) => Array<{ properties?: Record<string, unknown> }>;
        }
      ).queryRenderedFeatures;
      const hit = typeof queryFeatures === "function" && "point" in event
        ? queryFeatures.call(map, (event as { point: unknown }).point, {
            layers: ["elements-circle", "elements-fill", "elements-line"]
          })[0]
        : undefined;
      const props = hit?.properties;
      if (props && typeof props.category === "string") {
        const elementId = String(props.id ?? "");
        if (pickableElementIds && elementId && pickableElementIds.includes(elementId)) {
          const picked = elementsRef.current.find((element) => element.id === elementId);
          onSelectedElementIdChangeRef.current?.(elementId);
          if (picked) onElementPickRef.current?.(picked);
          return;
        }
        if (!drawingEnabled) {
          const cat = findElementCategory(props.category);
          setInspectedElement({
            id: elementId,
            name: typeof props.name === "string" && props.name ? props.name : (cat?.label ?? props.category),
            categoryLabel: cat?.label ?? props.category,
            validationStatus: String(props.validation_status ?? "pending")
          });
          return;
        }
      }

      if (!drawingEnabled) {
        setInspectedElement(null);
        return;
      }
      const point: [number, number] = [event.lngLat.lng, event.lngLat.lat];
      if (selectionMode) {
        if (selectionMode === "point") {
          selectionPointsRef.current = [point];
          setSelectionPoints([point]);
          onGeometryChangeRef.current?.({ type: "Point", coordinates: point });
          return;
        }
        if (selectionMode === "line") {
          const nextPoints = [...selectionPointsRef.current, point];
          selectionPointsRef.current = nextPoints;
          setSelectionPoints(nextPoints);
          onGeometryChangeRef.current?.(
            nextPoints.length >= 2 ? { type: "LineString", coordinates: nextPoints } : null
          );
          return;
        }
        const nextPoints = [...selectionPointsRef.current, point];
        selectionPointsRef.current = nextPoints;
        setSelectionPoints(nextPoints);
        const geometry: GeoJsonGeometry | null =
          nextPoints.length > 2
            ? { type: "Polygon", coordinates: [[...nextPoints, nextPoints[0]]] }
            : null;
        onGeometryChangeRef.current?.(geometry);
        return;
      }
      commitDraft([...draftPointsRef.current, point]);
    };

    const handleMove = (event: maplibregl.MapMouseEvent) => {
      const canvas = map.getCanvas?.();
      if (!canvas?.style) return;
      if (drawingEnabled) { canvas.style.cursor = "crosshair"; return; }
      if (!pickableElementIds || pickableElementIds.length === 0) { canvas.style.cursor = ""; return; }
      const q = (map as unknown as { queryRenderedFeatures?: (p: unknown, o?: { layers?: string[] }) => Array<{ properties?: Record<string, unknown> }> }).queryRenderedFeatures;
      const hit = typeof q === "function" && "point" in event ? q.call(map, (event as { point: unknown }).point, { layers: ["elements-circle", "elements-fill", "elements-line"] })[0] : undefined;
      const id = String(hit?.properties?.id ?? "");
      canvas.style.cursor = id && pickableElementIds.includes(id) ? "pointer" : "grab";
    };

    map.on("click", handleClick);
    map.on("mousemove", handleMove);
    return () => {
      map.off("click", handleClick);
      map.off("mousemove", handleMove);
    };
  }, [drawingEnabled, commitDraft, selectionMode, pickableElementIds]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    const source = map.getSource("draft") as GeoJSONSource | undefined;
    if (source) {
      source.setData(draftToFeatureCollection(currentPoints));
    }
  }, [currentPoints]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    const source = map.getSource("element-selection") as GeoJSONSource | undefined;
    if (source) {
      source.setData(
        selectionMode
          ? selectionToFeatureCollection(selectedGeometry ?? null, selectionPoints, selectionMode)
          : EMPTY_FEATURE_COLLECTION
      );
    }
  }, [selectedGeometry, selectionPoints, selectionMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const source = map.getSource("selected-element") as GeoJSONSource | undefined;
    if (!source) return;
    const selected = props.selectedElementId ? elements.find((e) => e.id === props.selectedElementId) : null;
    source.setData(
      selected
        ? { type: "FeatureCollection", features: [{ type: "Feature", id: selected.id, properties: {}, geometry: selected.geometry as GeoJSON.Geometry }] }
        : EMPTY_FEATURE_COLLECTION
    );
  }, [props.selectedElementId, elements]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !editable || currentPoints.length === 0) {
      return;
    }

    const markers = currentPoints.map((point, index) => {
      const marker = new maplibregl.Marker({ draggable: true }).setLngLat(point).addTo(map);
      marker.on("dragend", () => {
        const lngLat = marker.getLngLat();
        commitDraft(
          draftPointsRef.current.map<[number, number]>((current, currentIndex) =>
            currentIndex === index ? [lngLat.lng, lngLat.lat] : current
          )
        );
      });
      return marker;
    });

    return () => {
      markers.forEach((marker) => marker.remove());
    };
  }, [currentPoints, editable, commitDraft]);

  const removeVertex = (index: number) => {
    commitDraft(currentPoints.filter((_, currentIndex) => currentIndex !== index));
  };

  const undo = () => {
    const previous = historyRef.current.pop();
    if (!previous) {
      return;
    }
    draftPointsRef.current = previous;
    notifyDraftChange(previous);
  };

  const clearDraft = () => {
    if (selectionMode) {
      selectionPointsRef.current = [];
      setSelectionPoints([]);
      onGeometryChangeRef.current?.(null);
      return;
    }
    commitDraft([]);
  };

  const undoSelectionPoint = () => {
    if (!selectionMode) return;
    const next = selectionPointsRef.current.slice(0, -1);
    selectionPointsRef.current = next;
    setSelectionPoints(next);
    if (selectionMode === "point") {
      onGeometryChangeRef.current?.(null);
      return;
    }
    if (selectionMode === "line") {
      onGeometryChangeRef.current?.(next.length >= 2 ? { type: "LineString", coordinates: next } : null);
      return;
    }
    onGeometryChangeRef.current?.(next.length > 2 ? { type: "Polygon", coordinates: [[...next, next[0]]] } : null);
  };

  const pickMode = !selectionMode && !!pickableElementIds && pickableElementIds.length > 0;
  const selectionActionLabel =
    selectionMode === "point"
      ? "Selecionar ponto"
      : selectionMode === "line"
        ? "Desenhar linha"
        : "Selecionar área";
  const drawingActionLabel = drawingEnabled
    ? selectionMode
      ? "Pausar seleção"
      : "Pausar desenho"
    : selectionMode
      ? selectionActionLabel
      : "Desenhar polígono";

  const legendItems = elementCategories
    .map((category) => ({
      ...category,
      color: elementCategoryColors[category.slug] ?? "#1D2A22",
      count: elements.filter((element) => element.category === category.slug).length
    }))
    .filter((item) => item.count > 0);

  const visibleCategorySet = new Set(visibleCategories ?? legendItems.map((item) => item.slug));
  const toggleCategory = (slug: string) => {
    setVisibleCategories((current) => {
      const base = new Set(current ?? legendItems.map((item) => item.slug));
      if (base.has(slug)) base.delete(slug); else base.add(slug);
      return Array.from(base);
    });
  };
  const setGroup = (slugs: string[]) => {
    const available = new Set(legendItems.map((i) => i.slug));
    setVisibleCategories(slugs.filter((s) => available.has(s)));
  };
  const waterSlugs = ["water-point","lago","rio","mina","acude","poco"];

  return (
    <section className="card map-shell" aria-labelledby="map-title">
      <div>
        <h2 id="map-title">Mapa da propriedade</h2>
        <p className="muted">
          {selectionMode
            ? selectionMode === "point"
              ? "Clique no mapa para marcar o ponto do elemento."
              : selectionMode === "line"
                ? "Desenhe a linha de corte. Com desenho pausado, clique em uma cerca para selecioná-la como base."
                : "Clique no mapa para desenhar a área do elemento."
            : pickMode
              ? "Clique em uma área no mapa para selecioná-la."
              : editable
                ? "Arraste os marcadores ou remova vértices para ajustar o perímetro."
                : "Clique para adicionar vértices do perímetro."}
        </p>
      </div>
      <div className="map-toolbar">
        <div className="basemap-control" role="group" aria-label="Base do mapa">
          <button
            type="button"
            aria-pressed={baseLayer === "streets"}
            onClick={() => setBaseLayer("streets")}
          >
            Ruas
          </button>
          <button
            type="button"
            aria-pressed={baseLayer === "satellite"}
            onClick={() => setBaseLayer("satellite")}
          >
            Satélite
          </button>
        </div>
        <div className="basemap-control" role="group" aria-label="Nível de zoom">
          <button type="button" aria-label="Aproximar mapa" onClick={() => mapRef.current?.zoomIn()}>
            +
          </button>
          <button type="button" aria-label="Afastar mapa" onClick={() => mapRef.current?.zoomOut()}>
            −
          </button>
        </div>
        {!pickMode ? (
          <button
            className="button primary"
            type="button"
            onClick={() => setDrawingEnabled((value) => !value)}
          >
            {drawingActionLabel}
          </button>
        ) : null}
        {!pickMode ? (
          <button className="button" type="button" onClick={selectionMode ? undoSelectionPoint : undo} disabled={selectionMode ? selectionPoints.length === 0 : historyRef.current.length === 0 && currentPoints.length === 0}>
            Desfazer ponto
          </button>
        ) : null}
        {!pickMode ? (
          <button className="button" type="button" onClick={clearDraft}>
            Limpar
          </button>
        ) : null}
        {!pickMode ? (
          <span className="muted">
            {selectionMode
              ? `${selectionPoints.length} pontos selecionados`
              : `${currentPoints.length} vértices`}
          </span>
        ) : (
          <span className="muted">Seleção por clique ativa</span>
        )}
        <span className="muted">
          Propriedades no mapa:{" "}
          <span data-testid="map-property-count">{properties.length}</span>{" "}
          da página carregada (até 100)
        </span>
        <span className="status map-status">
          {selectionMode
            ? "Seleção de elemento ativa"
            : pickMode
              ? "Clique em uma área"
              : editable
                ? "Edição de vértices ativa"
                : "Desenho de perímetro"}
        </span>
      </div>
      {editable ? (
        <div className="map-vertex-controls" aria-label="Controles de vértices">
          <span className="muted">Perímetro</span>
          {currentPoints.map((_, index) => (
            <button
              className="button danger"
              type="button"
              key={index}
              onClick={() => removeVertex(index)}
            >
              {`Remover vértice ${index + 1}`}
            </button>
          ))}
          <button
            className="button"
            type="button"
            onClick={undo}
            disabled={historyRef.current.length === 0}
          >
            Desfazer
          </button>
        </div>
      ) : null}
      <div ref={containerRef} className="map-canvas" role="application" aria-label="Mapa interativo" />
      {terrain && (
        <div className="map-legend" aria-label="Legenda do terreno">
          <span className="map-legend-status">
            {terrain.status === "ok"
              ? "Completo"
              : terrain.status === "partial"
                ? "Parcial"
                : "Indisponível"}
          </span>
          {terrain.sources.length > 0 && (
            <div>
              <strong>Fontes:</strong> {terrain.sources.slice(0,2).map(s => s.name).join(", ")}{terrain.sources.length > 2 ? ` +${terrain.sources.length - 2} mais` : ""}
            </div>
          )}
          {terrain.limitations.length > 0 && (
            <ul className="map-legend-limitations">
              {terrain.limitations.map((l) => <li key={l}>{l}</li>)}
            </ul>
          )}
        </div>
      )}
      {inspectedElement ? (
        <div className="map-element-callout" role="status" aria-label="Elemento selecionado no mapa">
          <div>
            <strong>{inspectedElement.name}</strong>
            <span className="muted">
              {` · ${inspectedElement.categoryLabel} · ${validationLabel(inspectedElement.validationStatus)}`}
            </span>
          </div>
          <button
            className="button"
            type="button"
            aria-label="Fechar detalhes do elemento"
            onClick={() => setInspectedElement(null)}
          >
            Fechar
          </button>
        </div>
      ) : null}
      {legendItems.length > 0 ? (
        <div className="map-legend" aria-label="Filtrar camadas no mapa">
          <span className="muted">Filtrar camadas:</span>
          <button type="button" className={`map-legend__item ${visibleCategories === null ? "is-active" : ""}`} onClick={() => setVisibleCategories(null)}>Todos</button>
          <button type="button" className="map-legend__item" onClick={() => setVisibleCategories([])}>Nenhum</button>
          <button type="button" className="map-legend__item" onClick={() => setGroup(["road"])}>Só estradas</button>
          <button type="button" className="map-legend__item" onClick={() => setGroup(waterSlugs)}>Só água</button>
          <button type="button" className="map-legend__item" onClick={() => setGroup(["road", ...waterSlugs])}>Estradas + água</button>
          {legendItems.map((item) => (
            <button
              key={item.slug}
              type="button"
              className={`map-legend__item ${visibleCategorySet.has(item.slug) ? "is-active" : ""}`}
              aria-pressed={visibleCategorySet.has(item.slug)}
              onClick={() => toggleCategory(item.slug)}
            >
              <span
                className="map-legend__swatch"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <span>
                {item.label} ({item.count})
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
