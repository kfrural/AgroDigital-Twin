import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentType } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOKEN_KEY } from "@/lib/auth";
import type { Property } from "@/types/api";
import DashboardPage from "./DashboardPage";

const originalFetch = globalThis.fetch;

const maplibreMock = vi.hoisted(() => ({
  clickCallbacks: [] as Array<(event: { lngLat: { lng: number; lat: number } }) => void>,
  flyTo: vi.fn(),
  mapRemove: vi.fn(),
  setLngLat: vi.fn(() => ({ addTo: vi.fn() })),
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
      setLngLat = maplibreMock.setLngLat;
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
          [-43.9, -19.9],
          [-43.8, -19.9],
          [-43.8, -19.8],
          [-43.9, -19.9]
        ]
      ]
    },
    area_ha: 12.3,
    perimeter_m: 1500,
    municipality: "Santa Bárbara",
    state: "MG",
    fiscal_module_ha: 10,
    size_class: "pequena",
    activities: ["pecuaria"],
    geometry_source: "user_drawing",
    validation_status: "validated",
    created_at: "2026-11-28T00:00:00Z",
    inferences: []
  };
}

type FetchMock = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

function createFetchMock(implementation: FetchMock) {
  return vi.fn<FetchMock>(implementation);
}

function renderHomeWithFetchMock(
  fetchMock: ReturnType<typeof createFetchMock>,
  Page: ComponentType = DashboardPage
) {
  vi.stubGlobal("fetch", fetchMock);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });

  return Object.assign(
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <Page />
        </MemoryRouter>
      </QueryClientProvider>
    ),
    { fetchMock }
  );
}

function renderHomeWithFetch(payload: unknown, Page: ComponentType = DashboardPage) {
  const response =
    payload instanceof Response
      ? payload
      : new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "content-type": "application/json" }
        });
  return renderHomeWithFetchMock(
    createFetchMock(async () => response.clone()),
    Page
  );
}

function clickMapPoints(points: [number, number][]) {
  fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
  for (const point of points) {
    act(() => {
      maplibreMock.clickCallbacks.at(-1)?.({
        lngLat: { lng: point[0], lat: point[1] }
      });
    });
  }
}

function clickMapTwice() {
  clickMapPoints([
    [-43.9, -19.9],
    [-43.8, -19.9]
  ]);
}

beforeEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  sessionStorage.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
  sessionStorage.clear();
  maplibreMock.clickCallbacks.length = 0;
  vi.clearAllMocks();
});

describe("DashboardPage interações", () => {
  it("envia filtros e mostra a mesma lista no mapa", async () => {
    renderHomeWithFetch([propertyFixture()]);
    fireEvent.change(screen.getByLabelText("Município"), {
      target: { value: "Santa Bárbara" }
    });
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining("municipality=Santa%20B%C3%A1rbara"),
        expect.anything()
      )
    );
    await waitFor(() =>
      expect(screen.getByTestId("map-property-count").textContent).toBe("1")
    );
  });

  it("bloqueia cadastro com menos de três vértices", async () => {
    const { fetchMock } = renderHomeWithFetch([]);
    clickMapTwice();
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar propriedade" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Desenhe pelo menos três vértices."
    );
    expect(
      fetchMock.mock.calls.some(([, init]) =>
        ["POST", "PUT"].includes(init?.method ?? "")
      )
    ).toBe(false);
  });

  it("bloqueia cadastro com vértices consecutivos idênticos sem POST ou PUT", async () => {
    vi.resetModules();
    vi.doMock("@/components/MapCanvas", () => ({
      default: ({
        properties,
        onDraftChange
      }: {
        properties: Property[];
        onDraftChange: (points: [number, number][]) => void;
      }) => (
        <div>
          <span data-testid="map-property-count">{properties.length}</span>
          <button
            type="button"
            onClick={() =>
              onDraftChange([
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
      const { default: DashboardWithDegenerateDraft } = await import("./DashboardPage");
      const { fetchMock } = renderHomeWithFetch([], DashboardWithDegenerateDraft);
      fireEvent.click(
        screen.getByRole("button", { name: "Aplicar rascunho degenerado" })
      );
      fireEvent.click(screen.getByRole("button", { name: "Cadastrar propriedade" }));

      expect((await screen.findByRole("alert")).textContent).toContain(
        "Vértices consecutivos idênticos não são permitidos."
      );
      expect(
        fetchMock.mock.calls.some(([, init]) =>
          ["POST", "PUT"].includes(init?.method ?? "")
        )
      ).toBe(false);
    } finally {
      vi.doUnmock("@/components/MapCanvas");
      vi.resetModules();
    }
  });

  it("limpa o rascunho após cadastro bem-sucedido", async () => {
    const { fetchMock } = renderHomeWithFetch([]);
    clickMapPoints([
      [-43.9, -19.9],
      [-43.8, -19.9],
      [-43.8, -19.8]
    ]);
    expect(screen.getByText("3 vértices")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cadastrar propriedade" }));

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([, init]) => init?.method === "POST" && String(init.body).includes("Polygon")
        )
      ).toBe(true)
    );
    await waitFor(() => expect(screen.getByText("0 vértices")).toBeTruthy());
  });

  it("oferece login quando a listagem responde 401", async () => {
    sessionStorage.setItem(TOKEN_KEY, "token-expirado");
    const { fetchMock } = renderHomeWithFetch(
      new Response(JSON.stringify({ detail: "Unauthorized" }), { status: 401 })
    );
    const link = await screen.findByRole("link", { name: "Ir para login" });

    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(link.getAttribute("href")).toBe("/login");
    expect(
      fetchMock.mock.calls.some(([, init]) =>
        ["POST", "PUT"].includes(init?.method ?? "")
      )
    ).toBe(false);
  });

  it("oferece nova tentativa quando a listagem falha na rede", async () => {
    const { fetchMock } = renderHomeWithFetchMock(
      createFetchMock(async () => {
        throw new Error("Failed to fetch");
      })
    );
    const retry = await screen.findByRole("button", { name: "Tentar novamente" });

    fireEvent.click(retry);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it("exibe mensagem legível quando a listagem falha na rede", async () => {
    renderHomeWithFetchMock(
      createFetchMock(async () => {
        throw new Error("Failed to fetch");
      })
    );

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Não foi possível conectar à API."
    );
  });

  it("mantém mensagem em português quando a resposta da listagem é inválida", async () => {
    renderHomeWithFetch({});

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Erro ao carregar propriedades.");
    expect(alert.textContent).not.toMatch(/Expected|received/i);
  });

  it("soma a área da página carregada e informa o limite de 100", async () => {
    renderHomeWithFetch([
      propertyFixture(),
      { ...propertyFixture(), id: "p2", name: "Sítio Vale", area_ha: 7.2 }
    ]);

    await waitFor(() => expect(screen.getByText("19,5 ha")).toBeTruthy());
    expect(
      screen.getAllByText(/da página carregada \(até 100\)/).length
    ).toBeGreaterThan(0);
  });
});
