import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { MemoryRouter, Route, Routes, useSearchParams } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import SuggestionReview from "./SuggestionReview";
import type { TerritoryElement } from "@/types/api";

const originalFetch = globalThis.fetch;

function suggestionFixture(overrides: Record<string, unknown> = {}): TerritoryElement {
  return {
    id: "e1",
    property_id: "p1",
    source_id: "osm-way-11",
    category: "vegetation",
    name: "Vegetação observada",
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [-43.94, -19.92],
          [-43.93, -19.92],
          [-43.93, -19.91],
          [-43.94, -19.91],
          [-43.94, -19.92]
        ]
      ]
    },
    attributes: {
      source_name: "OpenStreetMap",
      license: "ODbL",
      quality_flags: ["confianca_heuristica_nao_calibrada"],
      simulated: true,
      suggestion_key: "OpenStreetMap:way:11:vegetation"
    },
    confidence: 0.5,
    detection_method: "osm_feature_mapping_and_clipping",
    observed_at: "2026-12-20T12:00:00Z",
    validation_status: "pending_confirmation",
    created_at: "2026-12-20T12:05:00Z",
    ...overrides
  };
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" }
  });
}

function renderReview(inferences: TerritoryElement[], path = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  const Wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Wrapper>
        <Routes>
          <Route
            path="/"
            element={<SuggestionReview propertyId="p1" inferences={inferences} />}
          />
          <Route path="/propriedades/p1/elementos/vegetation" element={<LocationProbe />} />
        </Routes>
      </Wrapper>
    </MemoryRouter>
  );
}

function LocationProbe() {
  const [params] = useSearchParams();
  return <div>edit={params.get("edit")}</div>;
}

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
  vi.clearAllMocks();
});

describe("SuggestionReview", () => {
  it("mostra rastreabilidade e ações apenas para a sugestão pendente", () => {
    renderReview([
      suggestionFixture(),
      suggestionFixture({
        id: "e2",
        name: "Água confirmada",
        category: "waterbody",
        attributes: { source_name: "IBGE" },
        detection_method: "validacao manual",
        observed_at: "2026-12-19T12:00:00Z",
        confidence: 0.9,
        validation_status: "confirmed"
      })
    ]);

    expect(screen.getByText("OpenStreetMap")).toBeTruthy();
    expect(screen.getByText("ODbL")).toBeTruthy();
    expect(screen.getByText("50%")).toBeTruthy();
    expect(screen.getByText("2026-12-20T12:00:00Z")).toBeTruthy();
    expect(screen.getByText("osm_feature_mapping_and_clipping")).toBeTruthy();
    expect(screen.getByText("confianca_heuristica_nao_calibrada")).toBeTruthy();
    expect(screen.getByText("Simulado")).toBeTruthy();
    expect(screen.getByText("Pendente de confirmação")).toBeTruthy();
    expect(screen.getByText("Confirmado")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Confirmar" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Corrigir" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Descartar" })).toHaveLength(1);
    const confirmedItem = screen.getByText("Água confirmada").closest("li");
    expect(confirmedItem).not.toBeNull();
    expect(within(confirmedItem as HTMLElement).queryByRole("button")).toBeNull();
  });

  it("confirma a sugestão pelo endpoint de validação", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(suggestionFixture({ validation_status: "confirmed" }))
    );
    vi.stubGlobal("fetch", fetchMock);
    renderReview([suggestionFixture()]);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1/elements/e1/validation",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ status: "confirmed" })
      })
    );
  });

  it("mostra erro da API em role=alert", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ detail: "Sugestão já decidida." }, 422)
    );
    vi.stubGlobal("fetch", fetchMock);
    renderReview([suggestionFixture()]);

    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Sugestão já decidida.");
  });

  it("leva Corrigir ao formulário com o identificador da sugestão", async () => {
    renderReview([suggestionFixture()]);

    fireEvent.click(screen.getByRole("button", { name: "Corrigir" }));

    expect(await screen.findByText("edit=e1")).toBeTruthy();
  });
});
