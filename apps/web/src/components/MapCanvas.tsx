import { useCallback, useEffect, useRef, useState } from "react";
import maplibregl, {
  type GeoJSONSource,
  type LngLatLike,
  type Map,
  type Marker
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeocodeResult } from "@/lib/geocode";
import { getMapStyle, INITIAL_CENTER, INITIAL_ZOOM } from "@/lib/mapConfig";
import type { GeoJsonGeometry, Property } from "@/types/api";

type MapCanvasProps = {
  properties: Property[];
  initialGeometry?: GeoJsonGeometry;
  editable?: boolean;
  onPolygonChange?: (coordinates: [number, number][]) => void;
  focusLocation?: GeocodeResult | null;
  draftResetKey?: number;
};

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

export default function MapCanvas({
  properties,
  initialGeometry,
  editable = false,
  onPolygonChange,
  focusLocation,
  draftResetKey
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const propertiesRef = useRef(properties);
  const onPolygonChangeRef = useRef(onPolygonChange);
  const draftPointsRef = useRef<[number, number][]>([]);
  const historyRef = useRef<[number, number][][]>([]);
  const initializedGeometryRef = useRef<GeoJsonGeometry | undefined>(undefined);
  const draftResetKeyRef = useRef(draftResetKey);
  const [drawingEnabled, setDrawingEnabled] = useState(false);
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);

  useEffect(() => {
    onPolygonChangeRef.current = onPolygonChange;
  }, [onPolygonChange]);

  const commitPoints = useCallback((nextPoints: [number, number][]) => {
    historyRef.current.push(
      draftPointsRef.current.map((point) => [point[0], point[1]] as [number, number])
    );
    draftPointsRef.current = nextPoints;
    setDraftPoints(nextPoints);
    onPolygonChangeRef.current?.(nextPoints);
  }, []);

  useEffect(() => {
    if (!editable || !initialGeometry || initializedGeometryRef.current === initialGeometry) {
      return;
    }

    initializedGeometryRef.current = initialGeometry;
    historyRef.current = [];
    const points = polygonExteriorPoints(initialGeometry);
    draftPointsRef.current = points;
    setDraftPoints(points);
    onPolygonChangeRef.current?.(points);
  }, [editable, initialGeometry]);

  useEffect(() => {
    if (draftResetKey === undefined || draftResetKey === draftResetKeyRef.current) {
      return;
    }

    draftResetKeyRef.current = draftResetKey;
    commitPoints([]);
  }, [draftResetKey, commitPoints]);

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
      const last = draftPointsRef.current[draftPointsRef.current.length - 1];
      if (last && last[0] === point[0] && last[1] === point[1]) {
        return;
      }
      commitPoints([...draftPointsRef.current, point]);
    };

    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [drawingEnabled, commitPoints]);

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

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !editable || draftPoints.length === 0) {
      return;
    }

    const markers = draftPoints.map((point, index) => {
      const marker = new maplibregl.Marker({ draggable: true }).setLngLat(point).addTo(map);
      marker.on("dragend", () => {
        const lngLat = marker.getLngLat();
        commitPoints(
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
  }, [draftPoints, editable, commitPoints]);

  const removeVertex = (index: number) => {
    commitPoints(draftPointsRef.current.filter((_, currentIndex) => currentIndex !== index));
  };

  const undo = () => {
    const previous = historyRef.current.pop();
    if (!previous) {
      return;
    }
    draftPointsRef.current = previous;
    setDraftPoints(previous);
    onPolygonChangeRef.current?.(previous);
  };

  const clearDraft = () => {
    commitPoints([]);
  };

  return (
    <section className="card map-shell" aria-labelledby="map-title">
      <div>
        <h2 id="map-title">Mapa da propriedade</h2>
        <p className="muted">
          {editable
            ? "Arraste os marcadores ou remova vértices para ajustar o perímetro."
            : "Clique para adicionar vértices do perímetro."}
        </p>
      </div>
      <div className="map-toolbar">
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
        <span className="status">{editable ? "Edição de vértices ativa" : "Desenho de perímetro"}</span>
      </div>
      {editable ? (
        <div className="map-vertex-controls" aria-label="Controles de vértices">
          <span className="muted">Perímetro</span>
          {draftPoints.map((_, index) => (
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
    </section>
  );
}
