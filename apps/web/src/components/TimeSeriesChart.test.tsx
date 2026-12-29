import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import NdviTimeSeriesChart from "@/components/NdviTimeSeriesChart";

const originalFetch = globalThis.fetch;

function payload(includeNdwi: boolean) {
  return {
    property_id: "p1",
    element_id: null,
    code: "NDVI",
    unit: "ratio",
    method: "NDVI_sentinel2_zonal_mean",
    data_points: [
      { date: "2026-10-01", value: 0.41, element_id: null, cloud_cover_percent: 8 },
      { date: "2026-10-15", value: 0.48, element_id: null, cloud_cover_percent: 12 },
      { date: "2026-11-01", value: 0.52, element_id: null, cloud_cover_percent: 5 },
      { date: "2026-11-15", value: 0.61, element_id: null, cloud_cover_percent: 9 }
    ],
    ndwi_points: includeNdwi
      ? [
          { date: "2026-10-01", value: -0.12, element_id: null, cloud_cover_percent: 8 },
          { date: "2026-10-15", value: -0.09, element_id: null, cloud_cover_percent: 12 },
          { date: "2026-11-01", value: -0.04, element_id: null, cloud_cover_percent: 5 },
          { date: "2026-11-15", value: 0.02, element_id: null, cloud_cover_percent: 9 }
        ]
      : [],
    start_date: "2026-10-01",
    end_date: "2026-11-15",
    data_quality: "good",
    interpolation_used: false
  };
}

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}

function renderChart() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return render(
    <QueryClientProvider client={client}>
      <NdviTimeSeriesChart propertyId="p1" />
    </QueryClientProvider>
  );
}

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
});

describe("Série temporal aprimorada", () => {
  it("aplica zoom sobre as observações exibidas", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(payload(false)));
    vi.stubGlobal("fetch", fetchMock);
    renderChart();

    const chart = await screen.findByRole("img", { name: /Gráfico de NDVI com 4 observações/ });
    expect(chart).toBeTruthy();

    fireEvent.change(screen.getByRole("slider", { name: "Zoom da série" }), {
      target: { value: "2" }
    });
    expect(
      screen.getByRole("img", { name: /Gráfico de NDVI com 2 observações/ })
    ).toBeTruthy();
  });

  it("envia intervalo de datas e inclui NDWI quando solicitado", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      jsonResponse(payload(((init?.body as string) ?? "").includes('"include_ndwi":true')))
    );
    vi.stubGlobal("fetch", fetchMock);
    renderChart();
    await screen.findByRole("img", { name: /Gráfico de NDVI com 4 observações/ });

    fireEvent.change(screen.getByLabelText("Data inicial"), {
      target: { value: "2026-11-01" }
    });
    await screen.findByRole("img", { name: /Gráfico de NDVI/ });
    fireEvent.change(screen.getByLabelText("Data final"), {
      target: { value: "2026-11-15" }
    });
    await screen.findByRole("img", { name: /Gráfico de NDVI/ });
    fireEvent.click(screen.getByLabelText("Mostrar NDWI"));

    await waitFor(() => {
      const calls = fetchMock.mock.calls.map((call) => JSON.parse((call[1]?.body as string) ?? "{}"));
      expect(
        calls.some(
          (body) =>
            body.start_date === "2026-11-01T00:00:00.000Z" &&
            body.end_date === "2026-11-15T23:59:59.000Z" &&
            body.include_ndwi === true
        )
      ).toBe(true);
    });
    expect(await screen.findByRole("columnheader", { name: "NDWI" })).toBeTruthy();
    expect(screen.getByText(/NDVI e NDWI é indicador de observação/)).toBeTruthy();
  });
});
