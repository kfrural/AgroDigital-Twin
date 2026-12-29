import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  extractPolygonRing,
  ringToPolygon,
  validateRing,
  type LngLat
} from "@/lib/geometryEdit";
import type { GeoJsonGeometry } from "@/types/api";

export type PropertyDrawingEditorProps = {
  geometry: GeoJsonGeometry;
  onSave: (geometry: GeoJsonGeometry) => void | Promise<void>;
  onCancel: () => void;
  isSaving?: boolean;
  error?: string | null;
};

const SVG_WIDTH = 400;
const SVG_HEIGHT = 300;
const PAD = 24;

function createMapping(ring: LngLat[]) {
  const lngs = ring.map(([lng]) => lng);
  const lats = ring.map(([, lat]) => lat);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const spanLng = Math.max(maxLng - minLng, 0.0001);
  const spanLat = Math.max(maxLat - minLat, 0.0001);
  const paddedLng = spanLng * 1.2;
  const paddedLat = spanLat * 1.2;
  const originLng = minLng - spanLng * 0.1;
  const originLat = minLat - spanLat * 0.1;
  const scaleX = (SVG_WIDTH - PAD * 2) / paddedLng;
  const scaleY = (SVG_HEIGHT - PAD * 2) / paddedLat;
  return {
    stepLng: spanLng / 100,
    stepLat: spanLat / 100,
    project: ([lng, lat]: LngLat): [number, number] => [
      PAD + (lng - originLng) * scaleX,
      SVG_HEIGHT - PAD - (lat - originLat) * scaleY
    ],
    unproject: ([x, y]: [number, number]): LngLat => [
      originLng + (x - PAD) / scaleX,
      originLat + (SVG_HEIGHT - PAD - y) / scaleY
    ]
  };
}

export default function PropertyDrawingEditor({
  geometry,
  onSave,
  onCancel,
  isSaving = false,
  error = null
}: PropertyDrawingEditorProps) {
  const initialRing = useMemo(() => extractPolygonRing(geometry), [geometry]);
  const [ring, setRing] = useState<LngLat[]>(initialRing ?? []);
  const [validationError, setValidationError] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef<number | null>(null);
  const mapping = useMemo(() => createMapping(initialRing ?? []), [initialRing]);

  if (!initialRing) {
    return (
      <div className="card stack" role="region" aria-label="Edição de perímetro">
        <p className="muted">A edição de vértices está disponível para propriedades com perímetro Polygon.</p>
        <button className="button" type="button" onClick={onCancel}>Voltar</button>
      </div>
    );
  }

  const updateVertex = (index: number, next: LngLat) => {
    setValidationError(null);
    setRing((current) => current.map((vertex, i) => (i === index ? next : vertex)));
  };

  const pointerToUser = (event: PointerEvent<SVGSVGElement>): [number, number] => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) {
      return [0, 0];
    }
    return [
      ((event.clientX - rect.left) / rect.width) * SVG_WIDTH,
      ((event.clientY - rect.top) / rect.height) * SVG_HEIGHT
    ];
  };

  const handlePointerDown = (index: number, event: PointerEvent<SVGCircleElement>) => {
    event.stopPropagation();
    draggingRef.current = index;
    svgRef.current?.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const index = draggingRef.current;
    if (index === null) {
      return;
    }
    updateVertex(index, mapping.unproject(pointerToUser(event)));
  };

  const handlePointerUp = (event: PointerEvent<SVGSVGElement>) => {
    draggingRef.current = null;
    if (svgRef.current?.hasPointerCapture?.(event.pointerId)) {
      svgRef.current.releasePointerCapture?.(event.pointerId);
    }
  };

  const handleVertexKeyDown = (index: number, event: KeyboardEvent<SVGCircleElement>) => {
    const deltas: Record<string, [number, number]> = {
      ArrowLeft: [-mapping.stepLng, 0],
      ArrowRight: [mapping.stepLng, 0],
      ArrowUp: [0, mapping.stepLat],
      ArrowDown: [0, -mapping.stepLat]
    };
    const delta = deltas[event.key];
    if (!delta) {
      return;
    }
    event.preventDefault();
    const current = ring[index];
    updateVertex(index, [current[0] + delta[0], current[1] + delta[1]]);
  };

  const addVertexAfter = (index: number) => {
    setValidationError(null);
    setRing((current) => {
      const a = current[index];
      const b = current[(index + 1) % current.length];
      const midpoint: LngLat = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      return [...current.slice(0, index + 1), midpoint, ...current.slice(index + 1)];
    });
  };

  const removeVertex = (index: number) => {
    setValidationError(null);
    setRing((current) => current.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    const message = validateRing(ring);
    if (message) {
      setValidationError(message);
      return;
    }
    setValidationError(null);
    await onSave(ringToPolygon(ring));
  };

  const projected = ring.map(mapping.project);
  const path = projected
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");

  return (
    <div className="card stack" role="region" aria-label="Edição de perímetro">
      <div className="ndvi-chart__head">
        <div>
          <p className="eyebrow">Perímetro · edição</p>
          <h3>Ajustar vértices</h3>
        </div>
        <span className="muted">{ring.length} vértices</span>
      </div>
      <p className="muted">
        Arraste os vértices no esboço ou edite as coordenadas abaixo. As alterações
        só são aplicadas após salvar e passam pela validação de geometria da API.
      </p>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Esboço editável do perímetro"
        className="property-editor-svg"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <path d={`${path} Z`} className="property-editor-polygon" />
        {projected.map(([x, y], index) => (
          <circle
            key={index}
            data-testid={`property-vertex-${index}`}
            cx={x}
            cy={y}
            r={6}
            tabIndex={0}
            role="button"
            aria-label={`Vértice ${index + 1}`}
            className="property-editor-vertex"
            onPointerDown={(event) => handlePointerDown(index, event)}
            onKeyDown={(event) => handleVertexKeyDown(index, event)}
          />
        ))}
      </svg>
      <div className="property-editor-vertices">
        {ring.map(([lng, lat], index) => (
          <div key={index} className="property-editor-row">
            <span className="mono">{index + 1}</span>
            <label>
              <span>Longitude</span>
              <input
                type="number"
                step="any"
                aria-label={`Longitude do vértice ${index + 1}`}
                value={lng}
                onChange={(event) => {
                  if (event.target.value !== "") {
                    updateVertex(index, [Number(event.target.value), lat]);
                  }
                }}
              />
            </label>
            <label>
              <span>Latitude</span>
              <input
                type="number"
                step="any"
                aria-label={`Latitude do vértice ${index + 1}`}
                value={lat}
                onChange={(event) => {
                  if (event.target.value !== "") {
                    updateVertex(index, [lng, Number(event.target.value)]);
                  }
                }}
              />
            </label>
            <button className="button" type="button" onClick={() => addVertexAfter(index)}>
              Adicionar depois
            </button>
            <button
              className="button"
              type="button"
              disabled={ring.length <= 3}
              onClick={() => removeVertex(index)}
            >
              Remover
            </button>
          </div>
        ))}
      </div>
      {validationError ? <p className="status error" role="alert">{validationError}</p> : null}
      {error ? <p className="status error" role="alert">{error}</p> : null}
      <div className="action-row">
        <button className="button primary" type="button" disabled={isSaving} onClick={handleSave}>
          {isSaving ? "Salvando..." : "Salvar"}
        </button>
        <button className="button" type="button" disabled={isSaving} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
