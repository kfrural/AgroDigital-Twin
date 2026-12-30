import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useProperties } from "@/hooks/useProperties";
import { TOKEN_KEY } from "@/lib/auth";
import type { Property } from "@/types/api";
import PropertyPage from "./PropertyPage";

const maplibreMock = vi.hoisted(() => ({
  clickCallbacks: [] as Array<(event: { lngLat: { lng: number; lat: number } }) => void>,
  markers: [] as Array<{
    coordinates: { lng: number; lat: number };
    callbacks: Array<() => void>;
  }>,
  flyTo: vi.fn(),
  mapRemove: vi.fn(),
  setLngLat: vi.fn(),
  markerRemove: vi.fn(),
  getLayer: vi.fn(() => true),
  getStyle: vi.fn(() => ({
    layers: [{ id: "osm", layout: { visibility: "visible" } }]
  })),
  setLayoutProperty: vi.fn()
}));

vi.mock("maplibre-gl", () => ({
  default: {
    Map: class {
      on(event: string, callback: (event: unknown) => void) {
        if (event === "load") {
          callback({});
        }
        if (event === "click") {
          maplibreMock.clickCallbacks.push(
            callback as (event: { lngLat: { lng: number; lat: number } }) => void
          );
        }
      }
      addControl() {}
      addSource() {}
      addLayer() {}
      getLayer = maplibreMock.getLayer;
      getStyle = maplibreMock.getStyle;
      getSource() {
        return { setData: vi.fn() };
      }
      remove = maplibreMock.mapRemove;
      off() {}
      flyTo = maplibreMock.flyTo;
      setLayoutProperty = maplibreMock.setLayoutProperty;
    },
    NavigationControl: class {},
    Marker: class {
      private coordinates = { lng: 0, lat: 0 };
      private callbacks: Array<() => void> = [];

      constructor() {
        maplibreMock.markers.push({
          coordinates: this.coordinates,
          callbacks: this.callbacks
        });
      }

      setLngLat(coordinates: { lng: number; lat: number }) {
        this.coordinates.lng = coordinates.lng;
        this.coordinates.lat = coordinates.lat;
        maplibreMock.setLngLat(coordinates);
        return this;
      }

      addTo() {
        return this;
      }

      on(event: string, callback: () => void) {
        if (event === "dragend") {
          this.callbacks.push(callback);
        }
      }

      getLngLat() {
        return this.coordinates;
      }

      remove = maplibreMock.markerRemove;
    }
  }
}));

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
    inferences: [
      {
        id: "i1",
        property_id: "p1",
        source_id: "s1",
        category: "vegetation",
        name: "Vegetação observada",
        geometry: { type: "Point", coordinates: [-43.95, -19.95] },
        attributes: { index: "ndvi" },
        confidence: 0.72,
        detection_method: "sentinel2_ndvi",
        observed_at: "2026-11-27T12:00:00Z",
        validation_status: "validated",
        created_at: "2026-11-27T12:01:00Z"
      }
    ]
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

function createFetchMock(options: { secondGetName?: string; property?: Property } = {}) {
  let getCalls = 0;
  const property = options.property ?? propertyFixture();

  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (init?.method === "DELETE" && url.includes("/properties/p1")) {
      return { ok: true, status: 204, headers: new Headers(), json: async () => undefined };
    }
    if (init?.method === "PATCH" && url.includes("/properties/p1")) {
      const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
      return jsonResponse({
        ...structuredClone(property),
        ...payload
      });
    }
    if (init?.method === "PUT" && url.includes("/properties/p1/geometry")) {
      const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
      return jsonResponse({
        ...structuredClone(property),
        geometry: payload.geometry
      });
    }
    if ((!init?.method || init.method === "GET") && url.includes("/spectral-indices")) {
      return jsonResponse([]);
    }
    if ((!init?.method || init.method === "GET") && url.includes("/properties/p1/elements")) {
      return jsonResponse([]);
    }
    if ((!init?.method || init.method === "GET") && url.includes("/properties/p1")) {
      getCalls += 1;
      return jsonResponse({
        ...structuredClone(property),
        name:
          getCalls > 1 && options.secondGetName ? options.secondGetName : property.name
      });
    }
    return jsonResponse([]);
  });
}

function PropertyListProbe() {
  const { properties } = useProperties({ name: "Serra" });
  return <div data-testid="property-list-probe">{properties.length}</div>;
}

function renderPropertyPage(
  fetchMock: ReturnType<typeof createFetchMock>,
  Page: ComponentType = PropertyPage,
  options: { withListProbe?: boolean } = {}
) {
  vi.stubGlobal("fetch", fetchMock);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, structuralSharing: false } }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      {options.withListProbe ? <PropertyListProbe /> : null}
      <MemoryRouter initialEntries={["/propriedades/p1"]}>
        <Routes>
          <Route path="/propriedades/:id" element={<Page />} />
          <Route path="/" element={<div>Página inicial</div>} />
          <Route path="/propriedades" element={<div>Página inicial</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function clickMapPoint(longitude: number, latitude: number) {
  act(() => {
    maplibreMock.clickCallbacks.at(-1)?.({
      lngLat: { lng: longitude, lat: latitude }
    });
  });
}

function requestWithMethod(
  fetchMock: ReturnType<typeof createFetchMock>,
  method: string
) {
  return fetchMock.mock.calls.find(([, init]) => init?.method === method);
}

beforeEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  maplibreMock.markers.length = 0;
  sessionStorage.clear();
  sessionStorage.setItem(TOKEN_KEY, "token-valido");
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
  maplibreMock.clickCallbacks.length = 0;
  maplibreMock.markers.length = 0;
  vi.clearAllMocks();
});

describe("PropertyPage", () => {
  it("carrega detalhe da API pelo id", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);

    await waitFor(() => expect(screen.getByText("Fazenda Serra")).toBeTruthy());

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/properties/p1"),
      expect.objectContaining({ method: "GET" })
    );
  });

  it("mostra medidas calculadas pela API em IBM Plex Mono", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    const area = screen.getByText("12,3 ha");
    const perimeter = screen.getByText("1.500 m");
    expect(area.className).toContain("mono");
    expect(perimeter.className).toContain("mono");
  });

  it("exibe inferências reais com origem, data, método, confiança e validação", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    expect(screen.getByText("Vegetação observada")).toBeTruthy();
    expect(screen.getByText("s1")).toBeTruthy();
    expect(screen.getByText("2026-11-27T12:00:00Z")).toBeTruthy();
    expect(screen.getByText("sentinel2_ndvi")).toBeTruthy();
    expect(screen.getByText("72%")).toBeTruthy();
    expect(screen.getAllByText("Validado").length).toBeGreaterThan(0);
  });

  it("salva metadados sem alterar geometria", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Sítio Novo" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/properties/"),
        expect.objectContaining({ method: "PATCH" })
      )
    );
    const patchCall = requestWithMethod(fetchMock, "PATCH");
    const body = JSON.parse(String(patchCall?.[1]?.body)) as Record<string, unknown>;
    expect(body.name).toBe("Sítio Novo");
    expect(Object.prototype.hasOwnProperty.call(body, "geometry")).toBe(false);
    expect(JSON.stringify(body.inferences)).toContain('"id":"i1"');
    expect(requestWithMethod(fetchMock, "PUT")).toBeUndefined();
  });

  it("preserva atividades, origem e campos nulos da API ao editar apenas o nome", async () => {
    const property = {
      ...propertyFixture(),
      activities: ["agricultura", "soja"],
      geometry_source: "levantamento_antigo",
      municipality: null,
      state: null
    };
    const fetchMock = createFetchMock({ property });
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Sítio Novo" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));

    await waitFor(() => expect(requestWithMethod(fetchMock, "PATCH")).toBeDefined());
    const patchCall = requestWithMethod(fetchMock, "PATCH");
    const body = JSON.parse(String(patchCall?.[1]?.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      name: "Sítio Novo",
      activities: ["agricultura", "soja"],
      geometry_source: "levantamento_antigo",
      municipality: null,
      state: null
    });
  });

  it("atualiza a listagem filtrada após salvar metadados", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock, PropertyPage, { withListProbe: true });
    await screen.findByText("Fazenda Serra");

    const countListCalls = () =>
      fetchMock.mock.calls.filter(([input]) =>
        String(input).includes("/properties?name=Serra")
      ).length;
    await waitFor(() => expect(countListCalls()).toBeGreaterThan(0));
    const callsBeforeMutation = countListCalls();

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Sítio Novo" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));

    await waitFor(() => expect(countListCalls()).toBeGreaterThan(callsBeforeMutation));
  });

  it("envia PUT somente com geometria editada e preserva inferências", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    clickMapPoint(-44.05, -20);
    clickMapPoint(-43, -20);
    clickMapPoint(-43.5, -19.5);
    fireEvent.click(screen.getByRole("button", { name: "Salvar geometria" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/properties/p1/geometry"),
        expect.objectContaining({ method: "PUT" })
      )
    );
    const putCall = requestWithMethod(fetchMock, "PUT");
    const body = JSON.parse(String(putCall?.[1]?.body)) as {
      geometry: { type: string; coordinates: number[][][] };
      inferences: Property["inferences"];
    };
    expect(Object.keys(body).sort()).toEqual(["geometry", "inferences"]);
    expect(body.geometry.type).toBe("Polygon");
    expect(body.inferences[0]?.id).toBe("i1");
    expect(requestWithMethod(fetchMock, "PATCH")).toBeUndefined();
  });

  it("bloqueia geometria com menos de três vértices", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    clickMapPoint(-44.05, -20);
    clickMapPoint(-43, -20);
    fireEvent.click(screen.getByRole("button", { name: "Salvar geometria" }));

    expect(screen.getByText("Desenhe ao menos três vértices no mapa.")).toBeTruthy();
    expect(requestWithMethod(fetchMock, "PUT")).toBeUndefined();
  });

  it("rejeita vértices consecutivos idênticos", async () => {
    vi.resetModules();
    vi.doMock("@/components/MapCanvas", () => ({
      default: ({
        onPolygonChange
      }: {
        properties: Property[];
        onPolygonChange?: (points: [number, number][]) => void;
      }) => (
        <div>
          <button
            type="button"
            onClick={() =>
              onPolygonChange?.([
                [-43.9, -19.9],
                [-43.9, -19.9],
                [-43.8, -19.8]
              ])
            }
          >
            Aplicar rascunho degenerado
          </button>
        </div>
      )
    }));

    try {
      const { default: PropertyPageWithDegenerateDraft } = await import("./PropertyPage");
      const fetchMock = createFetchMock();
      renderPropertyPage(fetchMock, PropertyPageWithDegenerateDraft);
      await screen.findByText("Fazenda Serra");

      fireEvent.click(screen.getByRole("button", { name: "Aplicar rascunho degenerado" }));
      fireEvent.click(screen.getByRole("button", { name: "Salvar geometria" }));

      expect(
        screen.getByText("Vértices consecutivos idênticos não são permitidos.")
      ).toBeTruthy();
      expect(requestWithMethod(fetchMock, "PUT")).toBeUndefined();
    } finally {
      vi.doUnmock("@/components/MapCanvas");
      vi.resetModules();
    }
  });

  it("desfaz o último ponto pelo controle explícito", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    const map = screen.getByRole("region", { name: "Mapa da propriedade" });
    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    clickMapPoint(-44.1, -20.1);
    clickMapPoint(-44.2, -20.2);
    expect(within(map).getByText("2 vértices")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Desfazer ponto" }));
    expect(within(map).getByText("1 vértices")).toBeTruthy();
    expect(requestWithMethod(fetchMock, "PUT")).toBeUndefined();
  });

  it("adiciona vértice pelo mapa antes de salvar a geometria", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    clickMapPoint(-43.95, -19.95);
    const map = screen.getByRole("region", { name: "Mapa da propriedade" });
    expect(within(map).getByText("5 vértices")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Salvar geometria" }));

    await waitFor(() => expect(requestWithMethod(fetchMock, "PUT")).toBeDefined());
    const putCall = requestWithMethod(fetchMock, "PUT");
    const body = JSON.parse(String(putCall?.[1]?.body)) as {
      geometry: { coordinates: number[][][] };
    };
    const exteriorRing = body.geometry.coordinates[0];
    expect(exteriorRing).toHaveLength(6);
    expect(exteriorRing[5]).toEqual(exteriorRing[0]);
  });

  it("exclui após confirmação", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.click(screen.getByRole("button", { name: "Excluir propriedade" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/properties/"),
        expect.objectContaining({ method: "DELETE" })
      )
    );
    expect(
      fetchMock.mock.calls.filter(([, init]) => init?.method === "DELETE")
    ).toHaveLength(1);
  });

  it("desabilita a confirmação durante a exclusão pendente", async () => {
    let releaseDelete: (() => void) | undefined;
    const fetchMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        if (init?.method === "DELETE") {
          return await new Promise<ReturnType<typeof jsonResponse>>((resolve) => {
            releaseDelete = () => resolve(jsonResponse(undefined, 204));
          });
        }
        if (init?.method === "GET" && String(input).includes("/properties/p1")) {
          return jsonResponse(structuredClone(propertyFixture()));
        }
        return jsonResponse([]);
      }
    );
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.click(screen.getByRole("button", { name: "Excluir propriedade" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    const confirmButton = await waitFor(() => {
      const button = screen.getByRole("button", { name: "Confirmar exclusão" });
      expect(button).toHaveProperty("disabled", true);
      return button;
    });
    fireEvent.click(confirmButton);

    expect(
      fetchMock.mock.calls.filter(([, init]) => init?.method === "DELETE")
    ).toHaveLength(1);
    act(() => releaseDelete?.());
  });

  it("invalida a listagem filtrada após a exclusão confirmada", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock, PropertyPage, { withListProbe: true });
    await screen.findByText("Fazenda Serra");

    const countListCalls = () =>
      fetchMock.mock.calls.filter(([input]) =>
        String(input).includes("/properties?name=Serra")
      ).length;
    await waitFor(() => expect(countListCalls()).toBeGreaterThan(0));
    const callsBeforeDelete = countListCalls();

    fireEvent.click(screen.getByRole("button", { name: "Excluir propriedade" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(([, init]) => init?.method === "DELETE")
      ).toHaveLength(1)
    );
    await waitFor(() => expect(countListCalls()).toBeGreaterThan(callsBeforeDelete));
  });

  it("exige confirmação antes de excluir e navega para as propriedades", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.click(screen.getByRole("button", { name: "Excluir propriedade" }));
    expect(screen.getByRole("button", { name: "Confirmar exclusão" })).toBeTruthy();
    expect(requestWithMethod(fetchMock, "DELETE")).toBeUndefined();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("button", { name: "Confirmar exclusão" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Excluir propriedade" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() => expect(requestWithMethod(fetchMock, "DELETE")).toBeDefined());
    await waitFor(() => expect(screen.getByText("Página inicial")).toBeTruthy());
    expect(
      fetchMock.mock.calls.filter(([, init]) => init?.method === "DELETE")
    ).toHaveLength(1);
  });

  it("oferece login quando o detalhe responde 401", async () => {
    sessionStorage.setItem(TOKEN_KEY, "token-expirado");
    const fetchMock = vi.fn(async () =>
      jsonResponse({ detail: "Unauthorized" }, 401)
    );
    renderPropertyPage(fetchMock);

    const link = await screen.findByRole("link", { name: "Ir para login" });
    expect(link.getAttribute("href")).toBe("/login");
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("exibe erro ao carregar o detalhe da API", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ detail: "Propriedade indisponível" }, 500)
    );
    renderPropertyPage(fetchMock);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Erro ao carregar propriedade.");
  });

  it("exibe erro retornado pela mutation", async () => {
    const fetchMock = createFetchMock();
    fetchMock.mockImplementation(async (input: string | URL | Request, init?: RequestInit) => {
      if (init?.method === "PATCH" && String(input).includes("/properties/p1")) {
        return jsonResponse({ detail: "Nome já cadastrado" }, 400);
      }
      if (init?.method === "GET" && String(input).includes("/properties/p1")) {
        return jsonResponse(structuredClone(propertyFixture()));
      }
      return jsonResponse([]);
    });
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Nome inválido" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Nome já cadastrado")
    );
  });

  it("exibe mensagem em português quando a mutation falha na rede", async () => {
    const fetchMock = vi.fn(
      async (input: string | URL | Request, init?: RequestInit) => {
        if (init?.method === "PATCH") {
          throw new Error("Failed to fetch");
        }
        if (init?.method === "GET" && String(input).includes("/properties/p1")) {
          return jsonResponse(structuredClone(propertyFixture()));
        }
        return jsonResponse([]);
      }
    );
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Não foi possível conectar à API.");
    expect(alert.textContent).not.toContain("Failed to fetch");
  });

  it("mantém a edição ao recriar o objeto de geometria", async () => {
    const fetchMock = createFetchMock({ secondGetName: "Fazenda Serra Atualizada" });
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    clickMapPoint(-43.95, -19.95);
    const map = screen.getByRole("region", { name: "Mapa da propriedade" });
    expect(within(map).getByText("5 vértices")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Fazenda Serra Atualizada" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));

    await waitFor(() => expect(screen.getByText("Fazenda Serra Atualizada")).toBeTruthy());
    expect(within(map).getByText("5 vértices")).toBeTruthy();
  });

  it("salva a geometria carregada sem editar vértices", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    expect(screen.getByText("4 vértices definidos no mapa")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Salvar geometria" }));

    await waitFor(() => expect(requestWithMethod(fetchMock, "PUT")).toBeDefined());
    const putCall = requestWithMethod(fetchMock, "PUT");
    const body = JSON.parse(String(putCall?.[1]?.body)) as {
      geometry: { coordinates: number[][][] };
    };
    const exteriorRing = body.geometry.coordinates[0];
    expect(exteriorRing).toHaveLength(5);
    expect(exteriorRing[4]).toEqual(exteriorRing[0]);
  });

  it("mantém um único alerta quando há erro de formulário e da mutation", async () => {
    const fetchMock = createFetchMock();
    fetchMock.mockImplementation(async (input: string | URL | Request, init?: RequestInit) => {
      if (init?.method === "PATCH" && String(input).includes("/properties/p1")) {
        return jsonResponse({ detail: "Nome já cadastrado" }, 400);
      }
      if (init?.method === "GET" && String(input).includes("/properties/p1")) {
        return jsonResponse(structuredClone(propertyFixture()));
      }
      return jsonResponse([]);
    });
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Nome inválido" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Nome já cadastrado")
    );

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    clickMapPoint(-44.05, -20);
    clickMapPoint(-43, -20);
    fireEvent.click(screen.getByRole("button", { name: "Salvar geometria" }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Desenhe ao menos três vértices")
    );
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("oferece atalhos para as categorias de elementos e recomendações", async () => {
    const fetchMock = createFetchMock();
    renderPropertyPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    expect(screen.getByRole("link", { name: "Casa" }).getAttribute("href")).toBe(
      "/propriedades/p1/elementos/casa"
    );
    expect(screen.getByRole("link", { name: "Lago" }).getAttribute("href")).toBe(
      "/propriedades/p1/elementos/lago"
    );
    expect(screen.getByRole("link", { name: "Lavoura" }).getAttribute("href")).toBe(
      "/propriedades/p1/elementos/lavoura"
    );
    expect(screen.getByRole("link", { name: "Curral" }).getAttribute("href")).toBe(
      "/propriedades/p1/elementos/curral"
    );
    expect(
      screen.getByRole("link", { name: "Recomendações" }).getAttribute("href")
    ).toBe("/propriedades/p1/recomendacoes");
    expect(
      screen.getByRole("link", { name: "Ver desenho detalhado" }).getAttribute("href")
    ).toBe("/propriedades/p1/detalhe");
    expect(screen.getByRole("button", { name: "Baixar GeoJSON" })).toBeTruthy();
  });
});
