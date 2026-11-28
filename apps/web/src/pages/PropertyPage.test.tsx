import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PropertyPage from "./PropertyPage";

const maplibreMock = vi.hoisted(() => ({
  clickCallbacks: [] as Array<(event: { lngLat: { lng: number; lat: number } }) => void>,
  flyTo: vi.fn(),
  mapRemove: vi.fn(),
  setLngLat: vi.fn(),
  markerRemove: vi.fn()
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
      getSource() {
        return { setData: vi.fn() };
      }
      remove = maplibreMock.mapRemove;
      off() {}
      flyTo = maplibreMock.flyTo;
    },
    NavigationControl: class {},
    Marker: class {
      setLngLat(coordinates: unknown) {
        maplibreMock.setLngLat(coordinates);
        return this;
      }
      addTo() {
        return this;
      }
      on() {}
      getLngLat() {
        return { lng: 0, lat: 0 };
      }
      remove = maplibreMock.markerRemove;
    }
  }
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
    area_ha: 10,
    perimeter_m: 1000,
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

function jsonResponse(payload: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => payload
  };
}

function createFetchMock(options: { secondGetName?: string } = {}) {
  let getCalls = 0;
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (init?.method === "DELETE" && url.includes("/properties/p1")) {
      return { ok: true, status: 204, headers: new Headers(), json: async () => undefined };
    }
    if (init?.method === "PATCH" && url.includes("/properties/p1")) {
      const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
      return jsonResponse({
        ...structuredClone(propertyFixture()),
        ...payload
      });
    }
    if (init?.method === "PUT" && url.includes("/properties/p1/geometry")) {
      const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
      return jsonResponse({
        ...structuredClone(propertyFixture()),
        geometry: payload.geometry
      });
    }
    if (init?.method === "GET" && url.includes("/properties/p1")) {
      getCalls += 1;
      return jsonResponse({
        ...structuredClone(propertyFixture()),
        name:
          getCalls > 1 && options.secondGetName
            ? options.secondGetName
            : propertyFixture().name
      });
    }
    return jsonResponse([]);
  });
}

function renderPage(fetchMock: ReturnType<typeof createFetchMock>) {
  vi.stubGlobal("fetch", fetchMock);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, structuralSharing: false } }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/propriedades/p1"]}>
        <Routes>
          <Route path="/propriedades/:id" element={<PropertyPage />} />
          <Route path="/" element={<div>Página inicial</div>} />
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

beforeEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("PropertyPage", () => {
  it("carrega detalhe da API pelo id", async () => {
    const fetchMock = createFetchMock();
    renderPage(fetchMock);

    await waitFor(() => expect(screen.getByText("Fazenda Serra")).toBeTruthy());

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/properties/p1"),
      expect.objectContaining({ method: "GET" })
    );
  });

  it("envia PATCH ao salvar metadados", async () => {
    const fetchMock = createFetchMock();
    renderPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    const form = screen.getByRole("region", { name: "Cadastro da propriedade" });
    fireEvent.change(within(form).getByLabelText("Nome"), {
      target: { value: "Fazenda Serra Nova" }
    });
    fireEvent.click(within(form).getByRole("button", { name: "Salvar propriedade" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/properties/p1"),
        expect.objectContaining({
          method: "PATCH",
          body: expect.stringContaining("Fazenda Serra Nova")
        })
      )
    );
  });

  it("envia PUT com geometria editada e bloqueia polígono com menos de três vértices", async () => {
    const fetchMock = createFetchMock();
    renderPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.click(screen.getByRole("button", { name: "Remover vértice 4" }));
    fireEvent.click(screen.getByRole("button", { name: "Remover vértice 3" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar geometria" }));

    expect(screen.getByText("Desenhe ao menos três vértices no mapa.")).toBeTruthy();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "PUT")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    clickMapPoint(-43.95, -19.95);
    fireEvent.click(screen.getByRole("button", { name: "Salvar geometria" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/properties/p1/geometry"),
        expect.objectContaining({
          method: "PUT",
          body: expect.stringContaining('"type":"Polygon"')
        })
      )
    );
    const putCall = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
    const body = JSON.parse(String(putCall?.[1]?.body)) as {
      geometry: { coordinates: number[][][] };
    };
    const exteriorRing = body.geometry.coordinates[0];
    expect(exteriorRing).toHaveLength(4);
    expect(exteriorRing[3]).toEqual(exteriorRing[0]);
  });

  it("mantém a edição ao recriar o objeto de geometria", async () => {
    const fetchMock = createFetchMock({ secondGetName: "Fazenda Serra Atualizada" });
    renderPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    clickMapPoint(-43.95, -19.95);
    const map = screen.getByRole("region", { name: "Mapa da propriedade" });
    expect(within(map).getByText("5 vértices")).toBeTruthy();

    const form = screen.getByRole("region", { name: "Cadastro da propriedade" });
    fireEvent.change(within(form).getByLabelText("Nome"), {
      target: { value: "Fazenda Serra Atualizada" }
    });
    fireEvent.click(within(form).getByRole("button", { name: "Salvar propriedade" }));

    await waitFor(() => expect(screen.getByText("Fazenda Serra Atualizada")).toBeTruthy());
    expect(within(map).getByText("5 vértices")).toBeTruthy();
  });

  it("exige confirmação antes de excluir e navega para a raiz", async () => {
    const fetchMock = createFetchMock();
    renderPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.click(screen.getByRole("button", { name: "Excluir propriedade" }));
    expect(screen.getByRole("button", { name: "Confirmar exclusão" })).toBeTruthy();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("button", { name: "Confirmar exclusão" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Excluir propriedade" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/properties/p1"),
        expect.objectContaining({ method: "DELETE" })
      )
    );
    await waitFor(() => expect(screen.getByText("Página inicial")).toBeTruthy());
  });

  it("exibe erro ao carregar o detalhe da API", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ detail: "Propriedade indisponível" }, 500)
    );
    renderPage(fetchMock);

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
    renderPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Nome inválido" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar propriedade" }));

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Nome já cadastrado"));
  });

  it("salva a geometria carregada sem editar vértices", async () => {
    const fetchMock = createFetchMock();
    renderPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    const form = screen.getByRole("region", { name: "Cadastro da propriedade" });
    expect(within(form).getByText("4 vértices definidos no mapa")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Salvar geometria" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/properties/p1/geometry"),
        expect.objectContaining({ method: "PUT" })
      )
    );
    const putCall = fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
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
    renderPage(fetchMock);
    await screen.findByText("Fazenda Serra");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Nome inválido" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar propriedade" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Nome já cadastrado")
    );

    fireEvent.click(screen.getByRole("button", { name: "Remover vértice 4" }));
    fireEvent.click(screen.getByRole("button", { name: "Remover vértice 3" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar geometria" }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Desenhe ao menos três vértices")
    );
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});
