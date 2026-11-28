import { useEffect, useRef, useState } from "react";
import maplibregl, {
  type GeoJSONSource,
  type LngLatLike,
  type Map,
  type Marker
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeocodeResult } from "@/lib/geocode";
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
import type { Property } from "@/types/api";

type MapCanvasProps = {
  properties: Property[];
  onPolygonChange?: (coordinates: [number, number][]) => void;
  focusLocation?: GeocodeResult | null;
};

type BaseLayerState = {
  id: string;
  visibility: string;
};

const EMPTY_FEATURE_COLLECTION: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: []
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

export default function MapCanvas({ properties, onPolygonChange, focusLocation }: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const propertiesRef = useRef(properties);
  const baseLayersRef = useRef<BaseLayerState[]>([]);
  const baseLayerModeRef = useRef<BaseLayerMode>("streets");
  const mapLoadedRef = useRef(false);
  const [baseLayer, setBaseLayer] = useState<BaseLayerMode>("streets");
  const [drawingEnabled, setDrawingEnabled] = useState(false);
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);

  useEffect(() => {
    propertiesRef.current = properties;
  }, [properties]);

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

      mapLoadedRef.current = true;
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
    if (!map) {
      return;
    }

    const handleClick = (event: maplibregl.MapMouseEvent) => {
      if (!drawingEnabled) {
        return;
      }
      const point: [number, number] = [event.lngLat.lng, event.lngLat.lat];
      setDraftPoints((current) => {
        const next = [...current, point];
        onPolygonChange?.(next);
        return next;
      });
    };

    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [drawingEnabled, onPolygonChange]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    const source = map.getSource("draft") as GeoJSONSource | undefined;
    if (source) {
      source.setData(draftToFeatureCollection(draftPoints));
    }
  }, [draftPoints]);

  const clearDraft = () => {
    setDraftPoints([]);
    onPolygonChange?.([]);
  };

  return (
    <section className="card map-shell" aria-labelledby="map-title">
      <div>
        <h2 id="map-title">Mapa da propriedade</h2>
        <p className="muted">
          Clique para adicionar vértices do perímetro. Edição de vértices: TODO funcional explícito na UI.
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
        <button
          className="button primary"
          type="button"
          onClick={() => setDrawingEnabled((value) => !value)}
        >
          {drawingEnabled ? "Pausar desenho" : "Desenhar polígono"}
        </button>
        <button className="button" type="button" onClick={clearDraft}>
          Limpar
        </button>
        <span className="muted">{draftPoints.length} vértices</span>
        <span className="status">Editar vértices: TODO</span>
      </div>
      <div ref={containerRef} className="map-canvas" role="application" aria-label="Mapa interativo" />
    </section>
  );
}
