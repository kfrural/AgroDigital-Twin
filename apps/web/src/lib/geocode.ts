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
const ENDPOINT = "https://nominatim.openstreetmap.org/search";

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

  const payload = (await response.json()) as NominatimItem[];
  return payload.flatMap((item) => {
    const latitude = item.lat == null || item.lat === "" ? Number.NaN : Number(item.lat);
    const longitude = item.lon == null || item.lon === "" ? Number.NaN : Number(item.lon);
    const label = item.display_name?.trim() ?? "";

    if (!label || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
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
