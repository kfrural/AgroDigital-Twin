import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppShell from "@/app/AppShell";
import DashboardHero from "@/components/DashboardHero";
import NdviTimeSeriesChart from "@/components/NdviTimeSeriesChart";
import ObservabilityPanel from "@/components/ObservabilityPanel";
import WeatherForecastStrip from "@/components/WeatherForecastStrip";

const originalFetch = globalThis.fetch;

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" }
  });
}

function renderWithQuery(element: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return render(
    <QueryClientProvider client={client}>{element}</QueryClientProvider>
  );
}

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("Componentes de observação", () => {
  it("renderiza série NDVI com tabela acessível e disclaimer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          property_id: "p1",
          element_id: null,
          code: "NDVI",
          unit: "ratio",
          method: "ndvi_timeseries_observed",
          data_points: [
            { date: "2026-11-01", value: 0.51, element_id: null, cloud_cover_percent: 8 },
            { date: "2026-11-15", value: 0.63, element_id: null, cloud_cover_percent: 12 }
          ],
          start_date: "2026-11-01",
          end_date: "2026-11-15",
          data_quality: "good",
          interpolation_used: false
        })
      )
    );

    renderWithQuery(<NdviTimeSeriesChart propertyId="p1" />);
    expect(await screen.findByRole("img", { name: /Gráfico de NDVI/ })).toBeTruthy();
    expect(screen.getByText("NDVI por data")).toBeTruthy();
    expect(screen.getAllByText("0,630").length).toBeGreaterThan(0);
    expect(screen.getByText(/não constitui diagnóstico/)).toBeTruthy();
  });

  it("mostra previsão com origem e disclaimer observacional", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          available: true,
          source: "Open-Meteo Forecast (ECMWF/ICON)",
          method: "previsao_diaria_grade_modelo_global",
          generated_at: "2026-12-22T12:00:00Z",
          reason: null,
          latitude: -19.9,
          longitude: -43.9,
          days: [
            {
              date: "2026-12-23",
              temperature_max_c: 28,
              temperature_min_c: 17,
              precipitation_mm: 4.5,
              wind_speed_max_ms: 10
            }
          ],
          disclaimer: "Estimativa de apoio, não diagnóstico agronômico."
        })
      )
    );

    renderWithQuery(<WeatherForecastStrip propertyId="p1" />);
    expect(await screen.findByText("4,5 mm")).toBeTruthy();
    expect(screen.getByText("Próximos dias")).toBeTruthy();
    expect(screen.getByText(/não diagnóstico agronômico/)).toBeTruthy();
  });

  it("mostra KPIs do dashboard com disclaimer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          owner_id: "u1",
          generated_at: "2026-12-22T12:00:00Z",
          properties_count: 2,
          total_area_ha: 125.5,
          total_elements_count: 14,
          open_alerts_count: 3,
          latest_ndvi: 0.61,
          latest_ndvi_at: "2026-12-20T12:00:00Z",
          simulated: false,
          data_sources: ["dados do usuário"],
          disclaimer: "Resumo observacional, não diagnóstico."
        })
      )
    );

    renderWithQuery(<DashboardHero propertyCount={2} />);
    expect(await screen.findByText("0,610")).toBeTruthy();
    expect(screen.getByText("125,5 ha")).toBeTruthy();
    expect(screen.getByText(/Resumo observacional/)).toBeTruthy();
  });

  it("abre a aba de estimativa de safra sem inventar números quando não há modelo", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("model-info")) {
          return jsonResponse({
            available: false,
            model_type: "GradientBoostingRegressor",
            version: null,
            trained_at: null,
            metrics: null,
            residual_std: null,
            data_origin: null,
            disclaimer: "Estimativa estatística, não laudo.",
            limitations: ["Sem estimativa sem histórico validado."]
          });
        }
        return jsonResponse({ divergences: [], overall_status: "no_data", disclaimer: "Observação." });
      })
    );

    renderWithQuery(<ObservabilityPanel propertyId="p1" />);
    fireEvent.click(screen.getByRole("tab", { name: "Estimativa de safra" }));
    expect(await screen.findByText(/Ainda não há modelo treinado/)).toBeTruthy();
    expect(screen.queryByText(/kg\/ha$/)).toBeNull();
  });

  it("persiste o tema escuro e mantém o hambúrguer à direita quando recolhido", () => {
    render(
      <MemoryRouter>
        <AppShell>
          <div>Conteúdo</div>
        </AppShell>
      </MemoryRouter>
    );
    const toggle = screen.getByRole("button", { name: "Ativar tema escuro" });
    fireEvent.click(toggle);
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("agrodigital_theme")).toBe("dark");

    fireEvent.click(screen.getByRole("button", { name: "Esconder menu" }));
    expect(screen.getByRole("button", { name: "Mostrar menu" })).toBeTruthy();
    expect(document.querySelector(".app-shell__collapsed-actions .nav-show-button")).toBeTruthy();
  });
});
