import type { StyleSpecification } from "maplibre-gl";

export const INITIAL_CENTER: [number, number] = [-43.9, -19.9];
export const INITIAL_ZOOM = 12;
export const SATELLITE_SOURCE_ID = "basemap-satellite";
export const SATELLITE_LAYER_ID = "basemap-satellite";
export const DEFAULT_SATELLITE_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
export const SATELLITE_ATTRIBUTION = "Tiles © Esri — Esri, Maxar, Earthstar Geographics";

export type BaseLayerMode = "streets" | "satellite";

const fallbackStyle: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors"
    }
  },
  layers: [
    {
      id: "osm",
      type: "raster",
      source: "osm"
    }
  ]
};

export function getMapStyle(): string | StyleSpecification {
  const styleUrl = import.meta.env.VITE_MAP_STYLE_URL;
  const apiKey = import.meta.env.VITE_MAP_API_KEY;

  if (styleUrl) {
    if (apiKey && styleUrl.includes("{key}")) {
      return styleUrl.replace("{key}", apiKey);
    }
    return styleUrl;
  }

  return fallbackStyle;
}

export function getSatelliteTileUrl(): string {
  return import.meta.env.VITE_SATELLITE_TILE_URL?.trim() || DEFAULT_SATELLITE_TILE_URL;
}
