import { BASE_URL, getToken } from "./auth";

export type ReportFormat = "geojson" | "html";

function resolveFileName(response: Response, fallback: string): string {
  const disposition = response.headers?.get?.("Content-Disposition");
  const match = disposition?.match(/filename="([^"]+)"/i);
  return match?.[1] || fallback;
}

export async function downloadReport(
  propertyId: string,
  format: ReportFormat,
  fallbackFileName: string
): Promise<void> {
  const headers: Record<string, string> = { Accept: "*/*" };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(
    `${BASE_URL}/properties/${propertyId}/report?format=${format}`,
    { headers }
  );
  if (!response.ok) {
    let message = `Não foi possível gerar o relatório (status ${response.status}).`;
    if (response.headers.get("content-type")?.includes("application/json")) {
      const payload = (await response.json()) as { detail?: unknown };
      if (typeof payload.detail === "string") {
        message = payload.detail;
      }
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = resolveFileName(response, fallbackFileName);
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
