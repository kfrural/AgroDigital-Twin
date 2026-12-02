import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RecommendationsPage from "./RecommendationsPage";

function jsonResponse(payload: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => payload
  };
}

function alertFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "a1",
    property_id: "p1",
    element_id: null,
    kind: "monitoramento",
    severity: "atencao",
    title: "Verificar área observada",
    description: "Variação observada na área monitorada.",
    evidence: {
      source_id: "cena-simulada-1",
      method: "comparacao-de-indices",
      date: "2026-11-27T12:00:00Z"
    },
    confidence: 0.72,
    observed_at: "2026-11-27T12:00:00Z",
    status: "open",
    recommended_action: "Conferir a área em campo antes de qualquer decisão.",
    validation_status: "pending",
    created_at: "2026-11-27T12:05:00Z",
    ...overrides
  };
}

function indicatorFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "i1",
    property_id: "p1",
    element_id: "e1",
    source_id: "cena-simulada-2",
    code: "NDVI",
    value: 0.64,
    unit: "indice",
    period_start: "2026-11-20T00:00:00Z",
    period_end: "2026-11-27T00:00:00Z",
    method: "sentinel2_ndvi",
    computed_at: "2026-11-27T11:00:00Z",
    validation_status: "validated",
    created_at: "2026-11-27T11:01:00Z",
    ...overrides
  };
}

function createFetchMock(alerts: unknown[] = [], indicators: unknown[] = []) {
  return vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("/alerts")) {
      return jsonResponse(structuredClone(alerts));
    }
    if (url.includes("/indicators")) {
      return jsonResponse(structuredClone(indicators));
    }
    return jsonResponse([]);
  });
}

function renderPage(fetchMock: ReturnType<typeof createFetchMock>) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, structuralSharing: false } }
  });
  vi.stubGlobal("fetch", fetchMock);

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/propriedades/p1/recomendacoes"]}>
        <Routes>
          <Route path="/propriedades/:id/recomendacoes" element={<RecommendationsPage />} />
          <Route path="/login" element={<div>Página de login</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("RecommendationsPage", () => {
  it("mostra alerta com ação sugerida e rastreabilidade", async () => {
    const fetchMock = createFetchMock([alertFixture()]);
    renderPage(fetchMock);

    expect(await screen.findByText("Verificar área observada")).toBeTruthy();
    expect(screen.getByText("Conferir a área em campo antes de qualquer decisão.")).toBeTruthy();
    expect(screen.getByText("cena-simulada-1")).toBeTruthy();
    expect(screen.getByText("2026-11-27T12:00:00Z")).toBeTruthy();
    expect(screen.getByText("comparacao-de-indices")).toBeTruthy();
    expect(screen.getByText("72%")).toBeTruthy();
    expect(screen.getByText("Pendente")).toBeTruthy();
  });

  it("mantém a rastreabilidade em uma lista de definições", async () => {
    const { container } = renderPage(createFetchMock([alertFixture()]));
    await screen.findByText("Verificar área observada");

    const metadata = container.querySelector(".element-card dl.element-meta");
    expect(metadata).toBeTruthy();
    expect(
      Array.from(metadata?.querySelectorAll("dt") ?? []).map((item) => item.textContent)
    ).toEqual(["Origem", "Data da observação", "Método", "Confiança", "Validação"]);
  });

  it("mostra indicador como observação com origem, período, método e validação", async () => {
    const fetchMock = createFetchMock([], [indicatorFixture()]);
    renderPage(fetchMock);

    expect(await screen.findByText("NDVI")).toBeTruthy();
    expect(screen.getByText("cena-simulada-2")).toBeTruthy();
    expect(screen.getByText("2026-11-20T00:00:00Z")).toBeTruthy();
    expect(screen.getByText("sentinel2_ndvi")).toBeTruthy();
    expect(screen.getByText("Validado")).toBeTruthy();
    expect(screen.getByText(/0,64 indice/)).toBeTruthy();
  });

  it("exibe Não informada para origem e data ausentes", async () => {
    const fetchMock = createFetchMock([
      alertFixture({ evidence: {}, observed_at: null })
    ]);
    renderPage(fetchMock);

    await screen.findByText("Verificar área observada");
    expect(screen.getAllByText("Não informada").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Não informado")).toBeTruthy();
  });

  it("exibe estado vazio quando não há alertas nem indicadores", async () => {
    const fetchMock = createFetchMock();
    renderPage(fetchMock);

    expect(
      await screen.findByText("Nenhuma recomendação disponível para esta propriedade.")
    ).toBeTruthy();
  });

  it("exibe aviso de que as observações não substituem diagnóstico de campo", async () => {
    const fetchMock = createFetchMock([alertFixture()]);
    renderPage(fetchMock);

    expect(
      await screen.findByText(/Sinais de observação; não substituem diagnóstico de campo/)
    ).toBeTruthy();
  });

  it("oferece login quando a API responde 401", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ detail: "Unauthorized" }, 401));
    renderPage(fetchMock);

    const link = await screen.findByRole("link", { name: "Ir para login" });
    expect(link.getAttribute("href")).toBe("/login");
  });
});
