import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent
} from "react";
import {
  elementCategoryColors,
  findElementCategory
} from "@/lib/elementCategories";
import type { GeoJsonGeometry, Property, TerritoryElement } from "@/types/api";

export type PropertyDrawingViewerProps = {
  property: Property;
  elements: TerritoryElement[];
};

type ViewBox = { x: number; y: number; w: number; h: number };
type Point = [number, number];

const METERS_PER_DEG_LAT = 110540;
const METERS_PER_DEG_LNG = 111320;
const FALLBACK_BOX: ViewBox = { x: -50, y: -50, w: 100, h: 100 };
const MIN_SCALE = 0.1;
const MAX_SCALE = 20000;
const FIT_DURATION_MS = 250;
const LABEL_FONT_PX = 12;
const POINT_RADIUS_PX = 6;
const DEFAULT_VIEWPORT_WIDTH = 600;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function geometryPoints(geometry: GeoJsonGeometry): Point[] {
  const toPoint = (position: unknown): Point => {
    const [lng, lat] = position as [number, number];
    return [lng, lat];
  };
  switch (geometry.type) {
    case "Point":
      return [toPoint(geometry.coordinates)];
    case "LineString":
      return (geometry.coordinates as unknown[]).map(toPoint);
    case "Polygon":
      return (geometry.coordinates as unknown[][]).flatMap((ring) =>
        (ring as unknown[]).map(toPoint)
      );
    case "MultiPolygon":
      return (geometry.coordinates as unknown[][][]).flatMap((polygon) =>
        polygon.flatMap((ring) => (ring as unknown[]).map(toPoint))
      );
    default:
      return [];
  }
}

function createProjector(lng0: number, lat0: number): (point: Point) => Point {
  const cosLat = Math.cos((lat0 * Math.PI) / 180);
  return ([lng, lat]) => [
    (lng - lng0) * METERS_PER_DEG_LNG * cosLat,
    -(lat - lat0) * METERS_PER_DEG_LAT
  ];
}

function envelopeBox(points: Point[]): ViewBox {
  if (points.length === 0) {
    return { ...FALLBACK_BOX };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  let width = maxX - minX;
  let height = maxY - minY;
  if (width <= 0 && height <= 0) {
    return { ...FALLBACK_BOX, x: minX - 50, y: minY - 50 };
  }
  if (width <= 0) {
    width = height;
    minX -= width / 2;
  }
  if (height <= 0) {
    height = width;
    minY -= height / 2;
  }
  const padX = width * 0.05;
  const padY = height * 0.05;
  return {
    x: minX - padX,
    y: minY - padY,
    w: width + padX * 2,
    h: height + padY * 2
  };
}

function ringToPath(ring: Point[]): string {
  if (ring.length === 0) {
    return "";
  }
  const commands = ring.map(([x, y], index) =>
    `${index === 0 ? "M" : "L"}${x} ${y}`
  );
  return `${commands.join(" ")} Z`;
}

function lineToPath(points: Point[]): string {
  if (points.length === 0) {
    return "";
  }
  return points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ");
}

function validationLabel(status: string): string {
  const labels: Record<string, string> = {
    validated: "Validado",
    pending: "Pendente",
    corrected: "Corrigido",
    rejected: "Rejeitado"
  };
  return labels[status] ?? status;
}

function lerpBox(from: ViewBox, to: ViewBox, t: number): ViewBox {
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    w: from.w + (to.w - from.w) * t,
    h: from.h + (to.h - from.h) * t
  };
}

function clientToUser(
  svg: SVGSVGElement,
  box: ViewBox,
  clientX: number,
  clientY: number
): Point {
  const rect = svg.getBoundingClientRect();
  const scale = Math.min(rect.width / box.w, rect.height / box.h) || 1;
  const offsetX = (rect.width - box.w * scale) / 2;
  const offsetY = (rect.height - box.h * scale) / 2;
  return [
    box.x + (clientX - rect.left - offsetX) / scale,
    box.y + (clientY - rect.top - offsetY) / scale
  ];
}

export default function PropertyDrawingViewer({
  property,
  elements
}: PropertyDrawingViewerProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const lastPropertyIdRef = useRef(property.id);
  const panRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    box: ViewBox;
  } | null>(null);
  const [viewportWidth, setViewportWidth] = useState(DEFAULT_VIEWPORT_WIDTH);

  const projector = useMemo(() => {
    const points = geometryPoints(property.geometry);
    if (points.length === 0) {
      return createProjector(0, 0);
    }
    let lngMin = Infinity;
    let lngMax = -Infinity;
    let latMin = Infinity;
    let latMax = -Infinity;
    for (const [lng, lat] of points) {
      lngMin = Math.min(lngMin, lng);
      lngMax = Math.max(lngMax, lng);
      latMin = Math.min(latMin, lat);
      latMax = Math.max(latMax, lat);
    }
    return createProjector((lngMin + lngMax) / 2, (latMin + latMax) / 2);
  }, [property.geometry]);

  const projected = useMemo(() => {
    const project = (point: Point): Point => projector(point);
    const propertyPoints = geometryPoints(property.geometry).map(project);
    const elementGeometries = elements.map((element) => ({
      element,
      points: geometryPoints(element.geometry).map(project)
    }));
    return {
      propertyPoints,
      elementGeometries,
      allPoints: [
        ...propertyPoints,
        ...elementGeometries.flatMap(({ points }) => points)
      ]
    };
  }, [property.geometry, elements, projector]);

  const propertyBox = useMemo(
    () => envelopeBox(projected.propertyPoints),
    [projected.propertyPoints]
  );
  const initialBox = useMemo(
    () => envelopeBox(projected.allPoints),
    [projected.allPoints]
  );

  const [viewBox, setViewBox] = useState<ViewBox>(initialBox);
  const viewBoxRef = useRef(viewBox);
  useEffect(() => {
    viewBoxRef.current = viewBox;
  }, [viewBox]);

  useEffect(() => {
    if (lastPropertyIdRef.current === property.id) {
      return;
    }
    lastPropertyIdRef.current = property.id;
    setViewBox(envelopeBox(projected.propertyPoints));
  }, [property.id, projected.propertyPoints]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver !== "function") {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width && width > 0) {
        setViewportWidth(width);
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const clampBox = useCallback(
    (box: ViewBox): ViewBox => {
      const referenceWidth = propertyBox.w || 1;
      const scale = referenceWidth / box.w;
      if (scale <= MAX_SCALE && scale >= MIN_SCALE) {
        return box;
      }
      const targetWidth =
        scale > MAX_SCALE ? referenceWidth / MAX_SCALE : referenceWidth / MIN_SCALE;
      const factor = targetWidth / box.w;
      const centerX = box.x + box.w / 2;
      const centerY = box.y + box.h / 2;
      return {
        x: centerX - targetWidth / 2,
        y: centerY - (box.h * factor) / 2,
        w: targetWidth,
        h: box.h * factor
      };
    },
    [propertyBox.w]
  );

  const stopAnimation = useCallback(() => {
    if (animationRef.current !== null) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }, []);

  const zoomBy = useCallback(
    (factor: number, anchor?: Point) => {
      stopAnimation();
      setViewBox((previous) => {
        const targetWidth = previous.w * factor;
        const width = Math.min(
          Math.max(targetWidth, (propertyBox.w || 1) / MAX_SCALE),
          (propertyBox.w || 1) / MIN_SCALE
        );
        const height = previous.h * (width / previous.w);
        if (!anchor) {
          const centerX = previous.x + previous.w / 2;
          const centerY = previous.y + previous.h / 2;
          return clampBox({
            x: centerX - width / 2,
            y: centerY - height / 2,
            w: width,
            h: height
          });
        }
        const relativeX = (anchor[0] - previous.x) / previous.w;
        const relativeY = (anchor[1] - previous.y) / previous.h;
        return clampBox({
          x: anchor[0] - relativeX * width,
          y: anchor[1] - relativeY * height,
          w: width,
          h: height
        });
      });
    },
    [clampBox, propertyBox.w, stopAnimation]
  );

  const fit = useCallback(() => {
    stopAnimation();
    const target = envelopeBox(projected.allPoints);
    if (prefersReducedMotion() || typeof requestAnimationFrame !== "function") {
      setViewBox(target);
      return;
    }
    const from = viewBoxRef.current;
    const totalFrames = Math.max(1, Math.round(FIT_DURATION_MS / (1000 / 60)));
    let frame = 0;
    const step = () => {
      frame += 1;
      if (frame >= totalFrames) {
        setViewBox(target);
        animationRef.current = null;
        return;
      }
      const eased = 1 - Math.pow(1 - frame / totalFrames, 3);
      setViewBox(lerpBox(from, target, eased));
      animationRef.current = requestAnimationFrame(step);
    };
    animationRef.current = requestAnimationFrame(step);
  }, [projected.allPoints, stopAnimation]);

  useEffect(() => stopAnimation, [stopAnimation]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) {
      return;
    }
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const anchor = clientToUser(svg, viewBoxRef.current, event.clientX, event.clientY);
      zoomBy(event.deltaY > 0 ? 1.2 : 1 / 1.2, anchor);
    };
    svg.addEventListener("wheel", handleWheel, { passive: false });
    return () => svg.removeEventListener("wheel", handleWheel);
  }, [zoomBy]);

  const handlePointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) {
      return;
    }
    stopAnimation();
    panRef.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      box: viewBoxRef.current
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const pan = panRef.current;
    const svg = svgRef.current;
    if (!pan || !svg || pan.pointerId !== event.pointerId) {
      return;
    }
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(rect.width / pan.box.w, rect.height / pan.box.h) || 1;
    const deltaX = (event.clientX - pan.clientX) / scale;
    const deltaY = (event.clientY - pan.clientY) / scale;
    setViewBox({
      ...pan.box,
      x: pan.box.x - deltaX,
      y: pan.box.y - deltaY
    });
  };

  const handlePointerUp = (event: ReactPointerEvent<SVGSVGElement>) => {
    const pan = panRef.current;
    if (!pan || pan.pointerId !== event.pointerId) {
      return;
    }
    panRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const unit = viewBox.w / (viewportWidth || DEFAULT_VIEWPORT_WIDTH);
  const pointRadius = POINT_RADIUS_PX * unit;
  const labelFontSize = LABEL_FONT_PX * unit;

  const perimeterPath = ringToPath(projected.propertyPoints);

  return (
    <div className="drawing-viewer stack" ref={containerRef}>
      <div className="drawing-viewer-toolbar" role="toolbar" aria-label="Controles do desenho">
        <button
          className="button"
          type="button"
          aria-label="Aumentar zoom"
          style={{ minWidth: 44, minHeight: 44 }}
          onClick={() => zoomBy(1 / 1.5)}
        >
          +
        </button>
        <button
          className="button"
          type="button"
          aria-label="Diminuir zoom"
          style={{ minWidth: 44, minHeight: 44 }}
          onClick={() => zoomBy(1.5)}
        >
          −
        </button>
        <button
          className="button"
          type="button"
          aria-label="Enquadrar desenho"
          style={{ minHeight: 44 }}
          onClick={fit}
        >
          Enquadrar
        </button>
      </div>
      <svg
        ref={svgRef}
        className="drawing-viewer-svg"
        role="img"
        aria-label={`Desenho da propriedade ${property.name}`}
        viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
        preserveAspectRatio="xMidYMid meet"
        style={{
          width: "100%",
          height: 420,
          touchAction: "none",
          cursor: "grab",
          background: "var(--paper)",
          border: "1px solid var(--soil)"
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <path
          d={perimeterPath}
          fill="none"
          style={{ stroke: "var(--field)" }}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
        {projected.elementGeometries.map(({ element, points }) => {
          const color = elementCategoryColors[element.category] ?? "#1D2A22";
          const categoryLabel =
            findElementCategory(element.category)?.label ?? element.category;
          const title = `${element.name ?? categoryLabel} — ${categoryLabel} · ${validationLabel(element.validation_status)}`;
          if (element.geometry.type === "Point") {
            const [cx, cy] = points[0] ?? [0, 0];
            return (
              <g key={element.id}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={pointRadius}
                  fill={color}
                  stroke="#F7F7F0"
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                >
                  <title>{title}</title>
                </circle>
                {element.name ? (
                  <text
                    x={cx}
                    y={cy - pointRadius - 4 * unit}
                    fontSize={labelFontSize}
                    textAnchor="middle"
                    fill="#1D2A22"
                    stroke="#F7F7F0"
                    strokeWidth={3}
                    paintOrder="stroke"
                    style={{ pointerEvents: "none" }}
                  >
                    {element.name}
                  </text>
                ) : null}
              </g>
            );
          }
          const path =
            element.geometry.type === "LineString"
              ? lineToPath(points)
              : ringToPath(points);
          const labelAnchor = points.length
            ? (points.reduce(
                (acc, [x, y]) => [acc[0] + x / points.length, acc[1] + y / points.length],
                [0, 0] as Point
              ) as Point)
            : null;
          return (
            <g key={element.id}>
              <path
                d={path}
                fill={color}
                fillOpacity={0.35}
                stroke={color}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              >
                <title>{title}</title>
              </path>
              {element.name && labelAnchor ? (
                <text
                  x={labelAnchor[0]}
                  y={labelAnchor[1]}
                  fontSize={labelFontSize}
                  textAnchor="middle"
                  fill="#1D2A22"
                  stroke="#F7F7F0"
                  strokeWidth={3}
                  paintOrder="stroke"
                  style={{ pointerEvents: "none" }}
                >
                  {element.name}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
