import type { GeoJsonGeometry } from "@/types/api";

export type LngLat = [number, number];

export function extractPolygonRing(geometry: GeoJsonGeometry): LngLat[] | null {
  if (geometry.type !== "Polygon") {
    return null;
  }
  const outer = geometry.coordinates[0];
  if (!Array.isArray(outer) || outer.length < 4) {
    return null;
  }
  const ring = outer.map((position) => [Number(position[0]), Number(position[1])] as LngLat);
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) {
    return ring.slice(0, -1);
  }
  return ring;
}

export function closeRing(ring: LngLat[]): LngLat[] {
  return [...ring, ring[0]];
}

export function ringToPolygon(ring: LngLat[]): GeoJsonGeometry {
  return { type: "Polygon", coordinates: [closeRing(ring)] };
}

function orientation(a: LngLat, b: LngLat, c: LngLat): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function onSegment(a: LngLat, b: LngLat, p: LngLat): boolean {
  return (
    Math.min(a[0], b[0]) <= p[0] &&
    p[0] <= Math.max(a[0], b[0]) &&
    Math.min(a[1], b[1]) <= p[1] &&
    p[1] <= Math.max(a[1], b[1])
  );
}

function segmentsIntersect(a: LngLat, b: LngLat, c: LngLat, d: LngLat): boolean {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  if (o1 === 0 && onSegment(a, b, c)) return true;
  if (o2 === 0 && onSegment(a, b, d)) return true;
  if (o3 === 0 && onSegment(c, d, a)) return true;
  if (o4 === 0 && onSegment(c, d, b)) return true;
  return o1 * o2 < 0 && o3 * o4 < 0;
}

export function validateRing(ring: LngLat[]): string | null {
  if (ring.length < 3) {
    return "O perímetro precisa de pelo menos 3 vértices.";
  }
  for (const [lng, lat] of ring) {
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      return "Todas as coordenadas devem ser números válidos.";
    }
    if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
      return "Coordenadas fora dos limites geográficos.";
    }
  }
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    for (let j = i + 2; j < ring.length; j += 1) {
      if (i === 0 && j === ring.length - 1) {
        continue;
      }
      const c = ring[j];
      const d = ring[(j + 1) % ring.length];
      if (segmentsIntersect(a, b, c, d)) {
        return "O perímetro não pode se auto-intersectar.";
      }
    }
  }
  let doubleArea = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    doubleArea += a[0] * b[1] - b[0] * a[1];
  }
  if (Math.abs(doubleArea) < 1e-12) {
    return "O perímetro não pode ter área nula ou vértices colineares.";
  }
  return null;
}
