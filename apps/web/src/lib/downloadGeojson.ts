import { BASE_URL, getToken } from "./auth";

const DOWNLOAD_ERROR = "Não foi possível baixar o GeoJSON.";

function resolveFileName(response: Response, fallback: string): string {
  const disposition = response.headers?.get?.("Content-Disposition");
  const match = disposition?.match(/filename="([^"]+)"/i);
  return match?.[1] || fallback;
}

export async function downloadPropertyGeojson(
  propertyId: string,
  fileName: string
): Promise<void> {
  try {
    const headers: Record<string, string> = {};
    const token = getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const response = await fetch(`${BASE_URL}/properties/${propertyId}/geojson`, {
      headers
    });
    if (!response.ok) {
      throw new Error(DOWNLOAD_ERROR);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = resolveFileName(response, fileName);
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  } catch {
    throw new Error(DOWNLOAD_ERROR);
  }
}
