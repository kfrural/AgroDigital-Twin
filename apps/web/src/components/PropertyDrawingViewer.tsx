import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent
} from "react";
import {
  elementCategories,
  elementCategoryColors,
  findElementCategory
} from "@/lib/elementCategories";
import { formatNumber, validationLabel } from "@/lib/formatters";
import type {
  GeoJsonFeature,
  GeoJsonGeometry,
  Property,
  TerrainSnapshot,
  TerritoryElement
} from "@/types/api";

export type PropertyDrawingViewerProps = {
  property: Property;
  elements: TerritoryElement[];
  terrain?: TerrainSnapshot | null;
  areaType?: "pasture-fence" | "paddock" | "water-point";
  selectedElementId?: string | null;
  onSelectElement?: (element: TerritoryElement | null) => void;
  focusRequest?: { elementId: string; nonce: number } | null;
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
const VERTEX_RADIUS_PX = 3.5;
const DEFAULT_VIEWPORT = { width: 600, height: 420 };
const VEGETATION_COLOR = "#4f7d4a";
const WATER_COLOR = "#3d6f9e";
const ELEVATION_RAMP = ["#2c7bb6", "#abd9e9", "#ffffbf", "#fdae61", "#d7191c"];
const terrainStatusLabels: Record<TerrainSnapshot["status"], string> = {
  ok: "Completo",
  partial: "Parcial",
  unavailable: "Indisponível"
};

function elevationColor(value: number, min: number, max: number): string {
  const span = max - min;
  const ratio = span > 0 ? (value - min) / span : 0.5;
  const index = Math.min(
    ELEVATION_RAMP.length - 1,
    Math.max(0, Math.floor(ratio * ELEVATION_RAMP.length))
  );
  return ELEVATION_RAMP[index];
}

function terrainFeatureName(feature: GeoJsonFeature): string | null {
  const name = feature.properties.name;
  if (typeof name === "string" && name.trim()) {
    return name;
  }
  const tags = feature.properties.tags;
  if (tags && typeof tags === "object") {
    const tagValues = tags as Record<string, unknown>;
    const tagName = tagValues.name;
    if (typeof tagName === "string" && tagName.trim()) {
      return tagName;
    }
    for (const key of ["natural", "landuse", "waterway", "water"]) {
      const value = tagValues[key];
      if (typeof value === "string" && value.trim()) {
        return value;
      }
    }
  }
  return null;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function toPoint(position: unknown): Point {
  const [lng, lat] = position as [number, number];
  return [lng, lat];
}

function geometryPoints(geometry: GeoJsonGeometry): Point[] {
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

function geometryRings(
  geometry: GeoJsonGeometry,
  project: (point: Point) => Point
): Point[][] {
  switch (geometry.type) {
    case "Polygon":
      return (geometry.coordinates as unknown[][]).map((ring) =>
        (ring as unknown[]).map((pos) => project(toPoint(pos)))
      );
    case "MultiPolygon":
      return (geometry.coordinates as unknown[][][]).flatMap((polygon) =>
        polygon.map((ring) =>
          (ring as unknown[]).map((pos) => project(toPoint(pos)))
        )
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

function envelopeBox(points: Point[], minExtent = 0): ViewBox {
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
    const span = minExtent > 0 ? minExtent : FALLBACK_BOX.w;
    return { x: minX - span / 2, y: minY - span / 2, w: span, h: span };
  }
  if (width <= 0) {
    width = height;
    minX -= width / 2;
  }
  if (height <= 0) {
    height = width;
    minY -= height / 2;
  }
  if (minExtent > 0 && width < minExtent && height < minExtent) {
    const centerX = minX + width / 2;
    const centerY = minY + height / 2;
    width = minExtent;
    height = minExtent;
    minX = centerX - width / 2;
    minY = centerY - height / 2;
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

function ringsToPath(rings: Point[][]): string {
  return rings
    .filter((ring) => ring.length > 0)
    .map((ring) => {
      const commands = ring.map(([x, y], index) =>
        `${index === 0 ? "M" : "L"}${x} ${y}`
      );
      return `${commands.join(" ")} Z`;
    })
    .join(" ");
}

function lineToPath(points: Point[]): string {
  if (points.length === 0) {
    return "";
  }
  return points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ");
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

function niceStep(rawStep: number): number {
  if (rawStep <= 0 || !Number.isFinite(rawStep)) {
    return 10;
  }
  const exponent = Math.floor(Math.log10(rawStep));
  const power = Math.pow(10, exponent);
  const fraction = rawStep / power;
  if (fraction <= 1) {
    return power;
  }
  if (fraction <= 2) {
    return 2 * power;
  }
  if (fraction <= 5) {
    return 5 * power;
  }
  return 10 * power;
}

function formatDistanceMeters(meters: number): string {
  if (meters >= 1000) {
    return `${formatNumber(meters / 1000)} km`;
  }
  if (meters >= 1) {
    return `${formatNumber(meters)} m`;
  }
  return `${formatNumber(meters * 100)} cm`;
}

function formatZoomFactor(zoom: number): string {
  if (zoom >= 100) {
    return `${Math.round(zoom).toLocaleString("pt-BR")}×`;
  }
  return `${zoom.toFixed(1).replace(".", ",")}×`;
}

export default function PropertyDrawingViewer({
  property,
  elements,
  terrain,
  areaType,
  selectedElementId,
  onSelectElement,
  focusRequest
}: PropertyDrawingViewerProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const lastPropertyIdRef = useRef(property.id);
  const hasInteractedRef = useRef(false);
  const lastFocusNonceRef = useRef<number | null>(null);
  const panRef = useRef<{
    pointerId: number;
    clientX: number;
    clientY: number;
    moved: boolean;
    box: ViewBox;
  } | null>(null);
  const [viewport, setViewport] = useState(DEFAULT_VIEWPORT);
  const [isPanning, setIsPanning] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [showVertices, setShowVertices] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  void areaType;
  const [visibleTerrainLayers, setVisibleTerrainLayers] = useState({
    vegetation: true,
    water: true,
    topography: true
  });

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
    const projectCollection = (
      collection: TerrainSnapshot["vegetation"] | undefined
    ) =>
      (collection?.features ?? []).flatMap((feature) => {
        if (!feature.geometry) {
          return [];
        }
        return [
          {
            feature,
            points: geometryPoints(feature.geometry).map(project),
            rings: geometryRings(feature.geometry, project)
          }
        ];
      });
    const propertyRings = geometryRings(property.geometry, project);
    const propertyPoints = propertyRings.flatMap((ring) => {
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (
        ring.length > 1 &&
        first &&
        last &&
        first[0] === last[0] &&
        first[1] === last[1]
      ) {
        return ring.slice(0, -1);
      }
      return ring;
    });
    const elementGeometries = elements.map((element) => ({
      element,
      points: geometryPoints(element.geometry).map(project),
      rings: geometryRings(element.geometry, project)
    }));
    const topographySamples = (terrain?.topography?.samples ?? []).map(
      (sample) => ({
        ...sample,
        point: project([sample.longitude, sample.latitude])
      })
    );
    return {
      propertyRings,
      propertyPoints,
      elementGeometries,
      vegetation: projectCollection(terrain?.vegetation),
      water: projectCollection(terrain?.water),
      topographySamples,
      allPoints: [
        ...propertyPoints,
        ...elementGeometries.flatMap(({ points }) => points)
      ]
    };
  }, [property.geometry, elements, projector, terrain]);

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

  const toggleTerrainLayer = (layer: "vegetation" | "water" | "topography") => {
    setVisibleTerrainLayers((current) => ({ ...current, [layer]: !current[layer] }));
  };

  useEffect(() => {
    if (lastPropertyIdRef.current !== property.id) {
      lastPropertyIdRef.current = property.id;
      hasInteractedRef.current = false;
      setActiveCategory("all");
      setShowVertices(false);
      setVisibleTerrainLayers({
        vegetation: true,
        water: true,
        topography: true
      });
      setViewBox(initialBox);
      return;
    }
    if (!hasInteractedRef.current) {
      setViewBox(initialBox);
    }
  }, [property.id, initialBox]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver !== "function") {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setViewport({ width: rect.width, height: rect.height });
      }
    });
    observer.observe(svg);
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

  const animateToBox = useCallback(
    (rawTarget: ViewBox) => {
      stopAnimation();
      const target = clampBox(rawTarget);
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
    },
    [clampBox, stopAnimation]
  );

  const zoomBy = useCallback(
    (factor: number, anchor?: Point) => {
      hasInteractedRef.current = true;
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
    hasInteractedRef.current = false;
    animateToBox(envelopeBox(projected.allPoints));
  }, [animateToBox, projected.allPoints]);

  useEffect(() => {
    if (!focusRequest || lastFocusNonceRef.current === focusRequest.nonce) {
      return;
    }
    const target = projected.elementGeometries.find(
      ({ element }) => element.id === focusRequest.elementId
    );
    if (!target || target.points.length === 0) {
      return;
    }
    lastFocusNonceRef.current = focusRequest.nonce;
    hasInteractedRef.current = true;
    const minExtent = Math.max(15, (propertyBox.w || 100) * 0.08);
    animateToBox(envelopeBox(target.points, minExtent));
  }, [focusRequest, projected.elementGeometries, propertyBox.w, animateToBox]);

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
      moved: false,
      box: viewBoxRef.current
    };
    setIsPanning(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const pan = panRef.current;
    const svg = svgRef.current;
    if (!pan || !svg || pan.pointerId !== event.pointerId) {
      return;
    }
    const dxPx = event.clientX - pan.clientX;
    const dyPx = event.clientY - pan.clientY;
    if (!pan.moved && Math.hypot(dxPx, dyPx) > 3) {
      pan.moved = true;
      hasInteractedRef.current = true;
    }
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(rect.width / pan.box.w, rect.height / pan.box.h) || 1;
    const deltaX = dxPx / scale;
    const deltaY = dyPx / scale;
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
    setIsPanning(false);
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    }
  };

  const handleDoubleClick = (event: ReactMouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) {
      return;
    }
    const anchor = clientToUser(svg, viewBoxRef.current, event.clientX, event.clientY);
    zoomBy(1 / 1.8, anchor);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<SVGSVGElement>) => {
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomBy(1 / 1.5);
      return;
    }
    if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      zoomBy(1.5);
      return;
    }
    if (event.key === "0") {
      event.preventDefault();
      fit();
      return;
    }
    if (event.key === "Escape") {
      onSelectElement?.(null);
      return;
    }
    const stepX = viewBoxRef.current.w * 0.12;
    const stepY = viewBoxRef.current.h * 0.12;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      hasInteractedRef.current = true;
      setViewBox((prev) => ({ ...prev, x: prev.x - stepX }));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      hasInteractedRef.current = true;
      setViewBox((prev) => ({ ...prev, x: prev.x + stepX }));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      hasInteractedRef.current = true;
      setViewBox((prev) => ({ ...prev, y: prev.y - stepY }));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      hasInteractedRef.current = true;
      setViewBox((prev) => ({ ...prev, y: prev.y + stepY }));
    }
  };

  const unit = Math.max(
    viewBox.w / (viewport.width || DEFAULT_VIEWPORT.width),
    viewBox.h / (viewport.height || DEFAULT_VIEWPORT.height)
  );
  const pointRadius = POINT_RADIUS_PX * unit;
  const vertexRadius = VERTEX_RADIUS_PX * unit;
  const labelFontSize = LABEL_FONT_PX * unit;
  const labelHaloWidth = 3 * unit;
  const zoomFactor = (propertyBox.w || 1) / (viewBox.w || 1);

  const scaleBarMeters = niceStep(96 * unit);
  const scaleBarPx = Math.max(36, Math.min(160, Math.round(scaleBarMeters / unit)));

  const gridStep = niceStep(viewBox.w / 6);
  const visibleW = (viewport.width || DEFAULT_VIEWPORT.width) * unit;
  const visibleH = (viewport.height || DEFAULT_VIEWPORT.height) * unit;
  const visibleMinX = viewBox.x + viewBox.w / 2 - visibleW / 2;
  const visibleMaxX = visibleMinX + visibleW;
  const visibleMinY = viewBox.y + viewBox.h / 2 - visibleH / 2;
  const visibleMaxY = visibleMinY + visibleH;
  const gridStartX = Math.floor(visibleMinX / gridStep) * gridStep;
  const gridStartY = Math.floor(visibleMinY / gridStep) * gridStep;
  const gridXs: number[] = [];
  for (let gx = gridStartX; gx <= visibleMaxX && gridXs.length < 40; gx += gridStep) {
    gridXs.push(gx);
  }
  const gridYs: number[] = [];
  for (let gy = gridStartY; gy <= visibleMaxY && gridYs.length < 40; gy += gridStep) {
    gridYs.push(gy);
  }

  const categorySummary = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of elements) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    const ordered = elementCategories
      .filter((category) => counts.has(category.slug))
      .map((category) => ({
        slug: category.slug,
        label: category.label,
        color: elementCategoryColors[category.slug] ?? "#1D2A22",
        count: counts.get(category.slug) ?? 0
      }));
    for (const [slug, count] of counts.entries()) {
      if (!ordered.some((item) => item.slug === slug)) {
        ordered.push({
          slug,
          label: slug,
          color: elementCategoryColors[slug] ?? "#1D2A22",
          count
        });
      }
    }
    return ordered;
  }, [elements]);

  const visibleElements =
    activeCategory === "all"
      ? projected.elementGeometries
      : projected.elementGeometries.filter(
          ({ element }) => element.category === activeCategory
        );

  const perimeterPath = ringsToPath(projected.propertyRings);
  const topography = terrain?.topography ?? null;
  void (terrain ? terrain.vegetation.features.length + terrain.water.features.length : 0);

  const renderTerrainFeature = (
    feature: GeoJsonFeature,
    points: Point[],
    rings: Point[][],
    color: string,
    fallbackLabel: string,
    index: number
  ) => {
    const geometry = feature.geometry;
    if (!geometry) {
      return null;
    }
    const name = terrainFeatureName(feature);
    const title = `${name ?? fallbackLabel} · ${fallbackLabel}`;
    if (geometry.type === "Point") {
      const [cx, cy] = points[0] ?? [0, 0];
      return (
        <g key={`${color}-${feature.id ?? index}`}>
          <circle
            cx={cx}
            cy={cy}
            r={pointRadius * 0.9}
            fill={color}
            stroke="#F7F7F0"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          >
            <title>{title}</title>
          </circle>
        </g>
      );
    }

    const path =
      geometry.type === "LineString" ? lineToPath(points) : ringsToPath(rings);
    const labelAnchor = points.length
      ? (points.reduce(
          (acc, [x, y]) => [
            acc[0] + x / points.length,
            acc[1] + y / points.length
          ],
          [0, 0] as Point
        ) as Point)
      : null;

    return (
      <g key={`${color}-${feature.id ?? index}`}>
        <path
          d={path}
          fill={geometry.type === "LineString" ? "none" : color}
          fillOpacity={0.24}
          fillRule="evenodd"
          stroke={color}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        >
          <title>{title}</title>
        </path>
        {showLabels && name && labelAnchor ? (
          <text
            x={labelAnchor[0]}
            y={labelAnchor[1]}
            fontSize={labelFontSize}
            fontWeight={600}
            textAnchor="middle"
            fill="#1D2A22"
            stroke="#F7F7F0"
            strokeWidth={labelHaloWidth}
            paintOrder="stroke"
            style={{ pointerEvents: "none" }}
          >
            {name}
          </text>
        ) : null}
      </g>
    );
  };

  return (
    <div className="drawing-viewer stack" ref={containerRef}>
      <div className="drawing-viewer-toolbar" role="toolbar" aria-label="Controles do desenho">
        <div className="drawing-viewer-controls action-row">
          <button className="button secondary" type="button" aria-label="Aumentar zoom" onClick={() => zoomBy(1 / 1.5)}>+</button>
          <button className="button secondary" type="button" aria-label="Diminuir zoom" onClick={() => zoomBy(1.5)}>−</button>
          <button className="button secondary" type="button" aria-label="Enquadrar desenho" onClick={fit}>Enquadrar</button>
          <button className={`button ${showLabels ? "primary" : "secondary"}`} type="button" aria-pressed={showLabels} onClick={() => setShowLabels((prev) => !prev)}>{showLabels ? "Ocultar rótulos" : "Mostrar rótulos"}</button>
          <button className={`button ${showVertices ? "primary" : "secondary"}`} type="button" aria-pressed={showVertices} onClick={() => setShowVertices((prev) => !prev)}>{showVertices ? "Ocultar vértices" : "Mostrar vértices"}</button>
        </div>
        <div className="drawing-viewer-meta">
          <span className="drawing-zoom-badge mono" aria-label="Nível de ampliação">
            {formatZoomFactor(zoomFactor)}
          </span>
          <span className="muted">
            Grade: <span className="mono">{formatDistanceMeters(gridStep)}</span>
          </span>
        </div>
      </div>

      <svg
          ref={svgRef}
          className="drawing-viewer-svg"
          role="img"
          tabIndex={0}
          aria-label={`Desenho da propriedade ${property.name}`}
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
          preserveAspectRatio="xMidYMid meet"
          style={{ cursor: isPanning ? "grabbing" : "grab" }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={handleDoubleClick}
          onKeyDown={handleKeyDown}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              onSelectElement?.(null);
            }
          }}
        >
          <g className="drawing-grid" aria-hidden="true">
            {gridXs.map((gx) => (
              <line
                key={`gx-${gx}`}
                x1={gx}
                y1={visibleMinY}
                x2={gx}
                y2={visibleMaxY}
                stroke="var(--line)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {gridYs.map((gy) => (
              <line
                key={`gy-${gy}`}
                x1={visibleMinX}
                y1={gy}
                x2={visibleMaxX}
                y2={gy}
                stroke="var(--line)"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>

          {terrain && visibleTerrainLayers.vegetation
            ? projected.vegetation.map(({ feature, points, rings }, index) =>
                renderTerrainFeature(
                  feature,
                  points,
                  rings,
                  VEGETATION_COLOR,
                  "Vegetação",
                  index
                )
              )
            : null}

          {terrain && visibleTerrainLayers.water
            ? projected.water.map(({ feature, points, rings }, index) =>
                renderTerrainFeature(
                  feature,
                  points,
                  rings,
                  WATER_COLOR,
                  "Água",
                  index
                )
              )
            : null}

          <path
            d={perimeterPath}
            fill="var(--moss)"
            fillOpacity={0.1}
            fillRule="evenodd"
            style={{ stroke: "var(--field)" }}
            strokeWidth={2.5}
            vectorEffect="non-scaling-stroke"
          />

          {showVertices ? (
            <g aria-hidden="true">
              {projected.propertyPoints.map(([vx, vy], index) => (
                <circle
                  key={`v-${index}`}
                  data-testid="property-vertex"
                  cx={vx}
                  cy={vy}
                  r={vertexRadius}
                  fill="var(--paper)"
                  stroke="var(--field)"
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                >
                  <title>{`Vértice ${index + 1}`}</title>
                </circle>
              ))}
            </g>
          ) : null}

          {terrain && visibleTerrainLayers.topography && topography
            ? projected.topographySamples.map((sample) => (
                <g key={`${sample.longitude}-${sample.latitude}`}>
                  <circle
                    cx={sample.point[0]}
                    cy={sample.point[1]}
                    r={pointRadius * 0.72}
                    fill={elevationColor(
                      sample.elevation_m,
                      topography.min_elevation_m,
                      topography.max_elevation_m
                    )}
                    stroke="#1D2A22"
                    strokeWidth={1.2}
                    vectorEffect="non-scaling-stroke"
                  >
                    <title>
                      {`Elevação ${formatNumber(sample.elevation_m)} m · ${sample.latitude.toFixed(5)}, ${sample.longitude.toFixed(5)}`}
                    </title>
                  </circle>
                  {showLabels ? (
                    <text
                      x={sample.point[0]}
                      y={sample.point[1] - pointRadius - 5 * unit}
                      fontSize={labelFontSize}
                      fontWeight={700}
                      textAnchor="middle"
                      fill="#1D2A22"
                      stroke="#F7F7F0"
                      strokeWidth={labelHaloWidth}
                      paintOrder="stroke"
                      style={{ pointerEvents: "none" }}
                    >
                      {`${formatNumber(sample.elevation_m)} m`}
                    </text>
                  ) : null}
                </g>
              ))
            : null}

          {visibleElements.map(({ element, points, rings }) => {
            const color = elementCategoryColors[element.category] ?? "#1D2A22";
            const categoryLabel =
              findElementCategory(element.category)?.label ?? element.category;
            const title = `${element.name ?? categoryLabel} — ${categoryLabel} · ${validationLabel(element.validation_status)}`;
            const isSelected = selectedElementId === element.id;

            const handleSelect = (event: ReactMouseEvent<SVGElement>) => {
              event.stopPropagation();
              onSelectElement?.(element);
            };

            if (element.geometry.type === "Point") {
              const [cx, cy] = points[0] ?? [0, 0];
              return (
                <g
                  key={element.id}
                  onClick={handleSelect}
                  style={{ cursor: "pointer" }}
                >
                  {isSelected ? (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={pointRadius * 1.75}
                      fill="none"
                      stroke="var(--ochre)"
                      strokeWidth={2.5}
                      vectorEffect="non-scaling-stroke"
                    />
                  ) : null}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? pointRadius * 1.25 : pointRadius}
                    fill={color}
                    stroke="#F7F7F0"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                  >
                    <title>{title}</title>
                  </circle>
                  {showLabels && element.name ? (
                    <text
                      x={cx}
                      y={cy - pointRadius - 5 * unit}
                      fontSize={labelFontSize}
                      fontWeight={isSelected ? 700 : 600}
                      textAnchor="middle"
                      fill="#1D2A22"
                      stroke="#F7F7F0"
                      strokeWidth={labelHaloWidth}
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
                : ringsToPath(rings);
            const labelAnchor = points.length
              ? (points.reduce(
                  (acc, [x, y]) => [acc[0] + x / points.length, acc[1] + y / points.length],
                  [0, 0] as Point
                ) as Point)
              : null;

            return (
              <g
                key={element.id}
                onClick={handleSelect}
                style={{ cursor: "pointer" }}
              >
                <path
                  d={path}
                  fill={element.geometry.type === "LineString" ? "none" : color}
                  fillOpacity={isSelected ? 0.55 : 0.35}
                  fillRule="evenodd"
                  stroke={isSelected ? "var(--ochre)" : color}
                  strokeWidth={isSelected ? 3.5 : 2}
                  vectorEffect="non-scaling-stroke"
                >
                  <title>{title}</title>
                </path>
                {showLabels && element.name && labelAnchor ? (
                  <text
                    x={labelAnchor[0]}
                    y={labelAnchor[1]}
                    fontSize={labelFontSize}
                    fontWeight={isSelected ? 700 : 600}
                    textAnchor="middle"
                    fill="#1D2A22"
                    stroke="#F7F7F0"
                    strokeWidth={labelHaloWidth}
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

        <div className="drawing-viewer-overlay drawing-viewer-north mono" aria-hidden="true">
          ↑ N
        </div>
        <div
          className="drawing-viewer-overlay drawing-viewer-scale mono"
          aria-label={`Escala visual aproximada de ${formatDistanceMeters(scaleBarMeters)}`}
        >
          <span
            className="drawing-viewer-scale__bar"
            style={{ width: `${scaleBarPx}px` }}
          />
          <span>{formatDistanceMeters(scaleBarMeters)}</span>
        </div>

      {terrain ? (
        <section className="drawing-terrain-legend stack" aria-label="Legenda do terreno">
          <div className="drawing-terrain-legend__header">
            <div>
              <strong>Legenda geográfica</strong>
              <p className="muted">
                Área {formatNumber(property.area_ha)} ha · Perímetro{" "}
                {formatNumber(property.perimeter_m)} m
              </p>
            </div>
            <span className={`terrain-status terrain-status--${terrain.status}`}>
              {terrainStatusLabels[terrain.status]}
            </span>
          </div>

          <div className="drawing-terrain-legend__layers">
            <span>
              <span
                className="drawing-terrain-swatch"
                style={{ backgroundColor: VEGETATION_COLOR }}
                aria-hidden="true"
              />
              Vegetação: {terrain.vegetation.features.length}
            </span>
            <span>
              <span
                className="drawing-terrain-swatch"
                style={{ backgroundColor: WATER_COLOR }}
                aria-hidden="true"
              />
              Água: {terrain.water.features.length}
            </span>
            <span>
              <span
                className="drawing-terrain-swatch"
                style={{ background: ELEVATION_RAMP[3] }}
                aria-hidden="true"
              />
              Topografia: {topography?.samples.length ?? 0} amostras
            </span>
          </div>

          {topography ? (
            <div className="drawing-terrain-elevation">
              <div
                className="drawing-terrain-elevation__ramp"
                style={{
                  background: `linear-gradient(90deg, ${ELEVATION_RAMP.join(", ")})`
                }}
                aria-hidden="true"
              />
              <div className="drawing-terrain-elevation__labels">
                <span className="mono">
                  {formatNumber(topography.min_elevation_m)} m
                </span>
                <span>Média {formatNumber(topography.mean_elevation_m)} m</span>
                <span className="mono">
                  {formatNumber(topography.max_elevation_m)} m
                </span>
              </div>
              <p className="muted">
                Relevo de {formatNumber(topography.relief_m)} m ·{" "}
                {topography.method}
              </p>
            </div>
          ) : (
            <p className="muted">
              Topografia indisponível. Nenhuma elevação foi estimada.
            </p>
          )}

          {terrain.stale ? (
            <p className="muted">
              Dados podem estar desatualizados. A fonte externa não respondeu na
              última atualização.
            </p>
          ) : null}

          {terrain.sources.length > 0 ? (
            <p className="muted">
              Fontes: {terrain.sources.map((source) => source.name).join(", ")}
            </p>
          ) : null}

          {terrain.limitations.length > 0 ? (
            <ul className="drawing-terrain-limitations">
              {terrain.limitations.map((limitation) => (
                <li key={limitation}>{limitation}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <details className="drawing-filters-panel">
        <summary>Filtros e camadas do desenho</summary>
        <div className="stack">
          {categorySummary.length > 0 ? (
            <div className="drawing-viewer-filters" role="group" aria-label="Filtrar elementos no desenho">
              <button type="button" className={`map-legend__item ${activeCategory === "all" ? "is-active" : ""}`} aria-pressed={activeCategory === "all"} onClick={() => setActiveCategory("all")}>Todos ({elements.length})</button>
              {categorySummary.map((category) => (
                <button key={category.slug} type="button" className={`map-legend__item ${activeCategory === category.slug ? "is-active" : ""}`} aria-pressed={activeCategory === category.slug} onClick={() => setActiveCategory((current) => current === category.slug ? "all" : category.slug)}>
                  <span className="map-legend__swatch" style={{ backgroundColor: category.color }} aria-hidden="true" />
                  {category.label} ({category.count})
                </button>
              ))}
            </div>
          ) : <p className="muted">Sem elementos cadastrados para filtrar.</p>}

          {terrain ? (
            <div className="drawing-viewer-filters" role="group" aria-label="Camadas de terreno no desenho">
              <button type="button" className={`map-legend__item ${visibleTerrainLayers.vegetation ? "is-active" : ""}`} aria-pressed={visibleTerrainLayers.vegetation} onClick={() => toggleTerrainLayer("vegetation")}>
                <span className="map-legend__swatch" style={{ backgroundColor: VEGETATION_COLOR }} aria-hidden="true" />
                Vegetação ({terrain.vegetation.features.length})
              </button>
              <button type="button" className={`map-legend__item ${visibleTerrainLayers.water ? "is-active" : ""}`} aria-pressed={visibleTerrainLayers.water} onClick={() => toggleTerrainLayer("water")}>
                <span className="map-legend__swatch" style={{ backgroundColor: WATER_COLOR }} aria-hidden="true" />
                Água ({terrain.water.features.length})
              </button>
              <button type="button" className={`map-legend__item ${visibleTerrainLayers.topography ? "is-active" : ""}`} aria-pressed={visibleTerrainLayers.topography} disabled={!topography || topography.samples.length === 0} onClick={() => toggleTerrainLayer("topography")}>
                <span className="map-legend__swatch map-legend__swatch--elevation" aria-hidden="true" />
                Topografia ({topography?.samples.length ?? 0})
              </button>
            </div>
          ) : null}

          {visibleTerrainLayers.topography && topography && topography.samples.length > 0 ? (
            <div className="drawing-terrain-legend" aria-label="Legenda de altitude">
              <span className="muted">Altitude</span>
              <span className="mono">{formatNumber(topography.min_elevation_m)} m</span>
              <span className="drawing-terrain-ramp" aria-hidden="true" />
              <span className="mono">{formatNumber(topography.max_elevation_m)} m</span>
            </div>
          ) : null}

          <div className="drawing-legend" aria-label="Legenda de elementos">
            <span className="drawing-legend-item">
              <span className="drawing-swatch drawing-swatch--property" aria-hidden="true" />
              Perímetro da propriedade
            </span>
            <span className="drawing-legend-item">
              <span className="drawing-swatch" style={{ backgroundColor: VEGETATION_COLOR }} aria-hidden="true" />
              Vegetação (OSM)
            </span>
            <span className="drawing-legend-item">
              <span className="drawing-swatch" style={{ backgroundColor: WATER_COLOR }} aria-hidden="true" />
              Água (OSM)
            </span>
            {categorySummary.map((category) => (
              <span className="drawing-legend-item" key={category.slug}>
                <span className="drawing-swatch" style={{ backgroundColor: category.color }} aria-hidden="true" />
                {category.label} ({category.count})
              </span>
            ))}
          </div>
        </div>
      </details>

      <p className="muted drawing-viewer-hint">
        Arraste para mover, use a roda do mouse ou clique duas vezes para ampliar. Teclas: +/−, setas e 0 para enquadrar.
      </p>
    </div>
  );
}
