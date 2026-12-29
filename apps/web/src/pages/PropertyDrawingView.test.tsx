import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOKEN_KEY } from "@/lib/auth";
import type { Property, TerritoryElement } from "@/types/api";
import PropertyDrawingView from "./PropertyDrawingView";

function propertyFixture(): Property {
  return {
    id: "p1",
    owner_id: "u1",
    name: "Fazenda Serra",
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [-44, -20],
          [-43, -20],
          [-43, -19],
          [-44, -19],
          [-44, -20]
        ]
      ]
    },
    area_ha: 12.3,
    perimeter_m: 1500,
    municipality: "Belo Horizonte",
    state: "MG",
    fiscal_module_ha: null,
    size_class: null,
    activities: ["agricultura"],
    geometry_source: "user_drawing",
    validation_status: "validated",
    created_at: "2026-11-28T00:00:00Z",
    inferences: []
  };
}

function elementFixture(): TerritoryElement {
  return {
    id: "e1",
    property_id: "p1",
    source_id: "s1",
    category: "casa",
    name: "Casa principal",
    geometry: { type: "Point", coordinates: [-43.5, -19.5] },
    attributes: {},
    confidence: 0.8,
    detection_method: "manual",
    observed_at: "2026-11-27T12:00:00Z",
    validation_status: "validated",
    created_at: "2026-11-27T12:01:00Z"
  };
}

function jsonResponse(payload: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => payload
  };
}

function createFetchMock() {
  return vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("/properties/p1/elements")) {
      return jsonResponse([elementFixture()]);
    }
    if (url.includes("/properties/p1")) {
      return jsonResponse(propertyFixture());
    }
    return jsonResponse([]);
  });
}

function renderDetailPage(fetchMock: ReturnType<typeof createFetchMock>) {
  vi.stubGlobal("fetch", fetchMock);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, structuralSharing: false } }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/propriedades/p1/detalhe"]}>
        <Routes>
          <Route path="/propriedades/:id/detalhe" element={<PropertyDrawingView />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  sessionStorage.clear();
  sessionStorage.setItem(TOKEN_KEY, "token-valido");
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("PropertyDrawingView", () => {
  it("mostra o visor e o botão de download", async () => {
    const fetchMock = createFetchMock();
    renderDetailPage(fetchMock);

    expect(
      await screen.findByLabelText("Desenho da propriedade Fazenda Serra")
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Baixar GeoJSON" })).toBeTruthy();
    expect(screen.getAllByText("12,3 ha").length).toBeGreaterThan(0);
  });

  it("lista elementos com metadados de validação", async () => {
    const fetchMock = createFetchMock();
    renderDetailPage(fetchMock);

    expect((await screen.findAllByText("Casa principal")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Validado").length).toBeGreaterThan(0);
    expect(screen.getByText("manual")).toBeTruthy();
  });

  it("centraliza elemento selecionado no desenho ao clicar no botão", async () => {
    const fetchMock = createFetchMock();
    renderDetailPage(fetchMock);

    await screen.findByLabelText("Desenho da propriedade Fazenda Serra");
    const svg = screen.getByLabelText("Desenho da propriedade Fazenda Serra");
    const initialViewBox = svg.getAttribute("viewBox");

    fireEvent.click(screen.getByRole("button", { name: "Centralizar no desenho" }));

    await waitFor(() =>
      expect(screen.getByLabelText("Elemento selecionado")).toBeTruthy()
    );
    await waitFor(() =>
      expect(svg.getAttribute("viewBox")).not.toBe(initialViewBox)
    );
  });

  it("exibe estado de carregamento e erro de permissão", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/elements")) {
        return jsonResponse([]);
      }
      return jsonResponse({ detail: "Não encontrado" }, 404);
    });
    renderDetailPage(fetchMock);

    await waitFor(() =>
      expect(screen.getByRole("alert")).toBeTruthy()
    );
    expect(screen.getByText("Erro ao carregar propriedade.")).toBeTruthy();
  });

  it("edita e salva o perímetro pela API", async () => {
    const fetchMock = createFetchMock();
    renderDetailPage(fetchMock);

    await screen.findByLabelText("Desenho da propriedade Fazenda Serra");
    fireEvent.click(screen.getByRole("button", { name: "Editar perímetro" }));
    expect(await screen.findByRole("region", { name: "Edição de perímetro" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Longitude do vértice 1"), {
      target: { value: "-44.2" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          (call) => {
            const [url, init] = call as unknown as [string | URL | Request, RequestInit | undefined];
            return String(url).includes("/properties/p1/geometry") && init?.method === "PUT";
          }
        )
      ).toBe(true)
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Desenho da propriedade Fazenda Serra")).toBeTruthy()
    );
  });

  it("mostra erro quando o download do GeoJSON falha", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/geojson")) {
        return jsonResponse({ detail: "unauthorized" }, 401);
      }
      if (url.includes("/elements")) {
        return jsonResponse([]);
      }
      return jsonResponse(propertyFixture());
    });
    renderDetailPage(fetchMock);

    await screen.findByLabelText("Desenho da propriedade Fazenda Serra");
    fireEvent.click(screen.getByRole("button", { name: "Baixar GeoJSON" }));

    await waitFor(() =>
      expect(screen.getByText("Não foi possível baixar o GeoJSON.")).toBeTruthy()
    );
  });
});
