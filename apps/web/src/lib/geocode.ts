export type GeocodeResult = {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  source: string;
};

type NominatimItem = {
  place_id?: number;
  display_name?: string;
  lat?: string | null;
  lon?: string | null;
};

const SOURCE = "OpenStreetMap Nominatim";
const ENDPOINT =
  import.meta.env.VITE_GEOCODER_URL || "https://nominatim.openstreetmap.org/search";

export async function searchLocations(query: string, signal?: AbortSignal): Promise<GeocodeResult[]> {
  const normalizedQuery = query.trim();
  if (normalizedQuery.length < 3) {
    return [];
  }

  const url = new URL(ENDPOINT);
  url.search = new URLSearchParams({
    q: normalizedQuery,
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
    countrycodes: "br",
    "accept-language": "pt-BR"
  }).toString();

  const response = await fetch(url, {
    signal,
    headers: { Accept: "application/json" }
  });
  if (!response.ok) {
    throw new Error("Falha ao buscar localização");
  }

  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error("Resposta de localização inválida");
  }

  return payload.flatMap((value) => {
    if (typeof value !== "object" || value === null) {
      return [];
    }

    const item = value as NominatimItem;
    if (
      typeof item.display_name !== "string" ||
      typeof item.lat !== "string" ||
      typeof item.lon !== "string"
    ) {
      return [];
    }

    const latitude = Number(item.lat);
    const longitude = Number(item.lon);
    const label = item.display_name.trim();

    if (
      !label ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return [];
    }

    return [{
      id: String(item.place_id ?? `${longitude},${latitude}`),
      label,
      latitude,
      longitude,
      source: SOURCE
    }];
  });
}
