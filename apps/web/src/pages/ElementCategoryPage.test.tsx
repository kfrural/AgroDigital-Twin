import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ElementCategoryPage from "./ElementCategoryPage";

vi.mock("@/components/MapCanvas", () => ({
  default: ({
    onGeometryChange,
    selectionMode
  }: {
    onGeometryChange?: (geometry: unknown) => void;
    selectionMode?: string;
  }) => (
    <div>
      <button
        type="button"
        onClick={() =>
          onGeometryChange?.({
            type: selectionMode === "polygon" ? "Polygon" : "Point",
            coordinates:
              selectionMode === "polygon"
                ? [
                    [
                      [-43.94, -19.92],
                      [-43.93, -19.92],
                      [-43.93, -19.91],
                      [-43.94, -19.92]
                    ]
                  ]
                : [-43.935, -19.915]
          })
        }
      >
        Selecionar no mapa
      </button>
    </div>
  )
}));

function propertyFixture() {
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

function elementFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "e1",
    property_id: "p1",
    source_id: "levantamento-campo",
    category: "casa",
    name: "Casa principal",
    geometry: { type: "Point", coordinates: [-43.935, -19.915] },
    attributes: {},
    confidence: 0.85,
    detection_method: "levantamento manual",
    observed_at: "2026-11-27T12:00:00Z",
    validation_status: "validated",
    created_at: "2026-11-27T12:01:00Z",
    ...overrides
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

function createFetchMock(elements: unknown[] = [elementFixture()]) {
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (method === "GET" && url.includes("/properties/p1/elements")) {
      return jsonResponse(structuredClone(elements));
    }
    if (method === "GET" && url.includes("/properties/p1")) {
      return jsonResponse(propertyFixture());
    }
    if (method === "POST" && url.includes("/properties/p1/elements/e1/validation")) {
      const payload = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return jsonResponse(
        elementFixture({
          id: "e1",
          category: "vegetation",
          ...payload,
          validation_status: "corrected"
        })
      );
    }
    if (method === "POST" && url.includes("/properties/p1/elements")) {
      const payload = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return jsonResponse(elementFixture({ id: "e2", ...payload }), 201);
    }
    if (method === "PATCH" && url.includes("/properties/p1/elements/")) {
      const payload = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return jsonResponse(elementFixture(payload));
    }
    if (method === "DELETE" && url.includes("/properties/p1/elements/")) {
      return { ok: true, status: 204, headers: new Headers(), json: async () => undefined };
    }
    return jsonResponse([]);
  });
}

function renderPage(
  fetchMock: ReturnType<typeof createFetchMock>,
  path = "/propriedades/p1/elementos/casa"
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, structuralSharing: false } }
  });
  vi.stubGlobal("fetch", fetchMock);

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/propriedades/:id/elementos/:categoria" element={<ElementCategoryPage />} />
          <Route path="/login" element={<div>Página de login</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function requestWithMethod(
  fetchMock: ReturnType<typeof createFetchMock>,
  method: string
) {
  return fetchMock.mock.calls.find(([, init]) => (init?.method ?? "GET") === method);
}

beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("ElementCategoryPage", () => {
  it("filtra os elementos pela categoria da rota", async () => {
    const fetchMock = createFetchMock([
      elementFixture(),
      elementFixture({
        id: "e2",
        category: "lago",
        name: "Lago externo",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [-43.94, -19.92],
              [-43.93, -19.92],
              [-43.93, -19.91],
              [-43.94, -19.92]
            ]
          ]
        }
      })
    ]);
    renderPage(fetchMock);

    expect(await screen.findByText("Casa principal")).toBeTruthy();
    expect(screen.queryByText("Lago externo")).toBeNull();
  });

  it("exibe estado vazio quando a categoria não tem elementos", async () => {
    const fetchMock = createFetchMock([]);
    renderPage(fetchMock);

    expect(await screen.findByText("Nenhum elemento desta categoria foi registrado.")).toBeTruthy();
  });

  it("mostra origem, data, método, confiança e validação do elemento", async () => {
    const fetchMock = createFetchMock();
    renderPage(fetchMock);
    await screen.findByText("Casa principal");

    expect(screen.getByText("levantamento-campo")).toBeTruthy();
    expect(screen.getByText("2026-11-27T12:00:00Z")).toBeTruthy();
    expect(screen.getByText("levantamento manual")).toBeTruthy();
    expect(screen.getByText("85%")).toBeTruthy();
    expect(screen.getByText("Validado")).toBeTruthy();
  });

  it("cria elemento com a categoria da rota e a geometria selecionada", async () => {
    const fetchMock = createFetchMock([]);
    renderPage(fetchMock);
    await screen.findByText("Nenhum elemento desta categoria foi registrado.");

    fireEvent.change(screen.getByLabelText("Nome do elemento"), {
      target: { value: "Casa nova" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Selecionar no mapa" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar elemento" }));

    await waitFor(() => expect(requestWithMethod(fetchMock, "POST")).toBeDefined());
    const payload = JSON.parse(
      String(requestWithMethod(fetchMock, "POST")?.[1]?.body)
    ) as Record<string, unknown>;
    expect(payload).toMatchObject({
      category: "casa",
      name: "Casa nova",
      geometry: { type: "Point", coordinates: [-43.935, -19.915] }
    });
    expect(Object.prototype.hasOwnProperty.call(payload, "validation_status")).toBe(false);
  });

  it("edita elemento sem alterar a categoria", async () => {
    const fetchMock = createFetchMock();
    renderPage(fetchMock);
    await screen.findByText("Casa principal");

    fireEvent.click(screen.getByRole("button", { name: "Editar Casa principal" }));
    fireEvent.change(screen.getByLabelText("Nome do elemento"), {
      target: { value: "Casa revisada" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(requestWithMethod(fetchMock, "PATCH")).toBeDefined());
    expect(requestWithMethod(fetchMock, "PATCH")?.[0]).toContain(
      "/properties/p1/elements/e1"
    );
    const payload = JSON.parse(
      String(requestWithMethod(fetchMock, "PATCH")?.[1]?.body)
    ) as Record<string, unknown>;
    expect(payload).toEqual({ name: "Casa revisada" });
  });

  it("exclui elemento após confirmação", async () => {
    const fetchMock = createFetchMock();
    renderPage(fetchMock);
    await screen.findByText("Casa principal");

    fireEvent.click(screen.getByRole("button", { name: "Excluir Casa principal" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() => expect(requestWithMethod(fetchMock, "DELETE")).toBeDefined());
    expect(requestWithMethod(fetchMock, "DELETE")?.[0]).toContain(
      "/properties/p1/elements/e1"
    );
  });

  it("usa modo de seleção por área para lago", async () => {
    const fetchMock = createFetchMock([]);
    renderPage(fetchMock, "/propriedades/p1/elementos/lago");

    expect(await screen.findByText("Nenhum elemento desta categoria foi registrado.")).toBeTruthy();
    expect(screen.getByText("Selecione a área do elemento no mapa.")).toBeTruthy();
  });

  it("oferece login quando a API responde 401", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ detail: "Unauthorized" }, 401));
    renderPage(fetchMock);

    const link = await screen.findByRole("link", { name: "Ir para login" });
    expect(link.getAttribute("href")).toBe("/login");
  });

  it("corrige sugestão pendente aberta por ?edit e persiste a geometria", async () => {
    const fetchMock = createFetchMock([
      elementFixture({
        id: "e1",
        category: "vegetation",
        name: "Vegetação observada",
        validation_status: "pending_confirmation",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [-43.94, -19.92],
              [-43.935, -19.92],
              [-43.935, -19.915],
              [-43.94, -19.915],
              [-43.94, -19.92]
            ]
          ]
        }
      })
    ]);
    renderPage(fetchMock, "/propriedades/p1/elementos/vegetation?edit=e1");

    await screen.findByText("Vegetação observada");
    expect((screen.getByLabelText("Nome do elemento") as HTMLInputElement).value).toBe(
      "Vegetação observada"
    );

    fireEvent.change(screen.getByLabelText("Nome do elemento"), {
      target: { value: "Vegetação revisada" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Selecionar no mapa" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(requestWithMethod(fetchMock, "POST")).toBeDefined()
    );
    const request = requestWithMethod(fetchMock, "POST");
    expect(request?.[0]).toContain("/properties/p1/elements/e1/validation");
    const payload = JSON.parse(String(request?.[1]?.body)) as Record<string, unknown>;
    expect(payload).toMatchObject({
      status: "corrected",
      name: "Vegetação revisada",
      category: "vegetation",
      geometry: { type: "Polygon", coordinates: [[
        [-43.94, -19.92],
        [-43.93, -19.92],
        [-43.93, -19.91],
        [-43.94, -19.92]
      ]] }
    });
    expect(requestWithMethod(fetchMock, "PATCH")).toBeUndefined();
  });
});
