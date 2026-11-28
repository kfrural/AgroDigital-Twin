import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOKEN_KEY } from "@/lib/auth";
import HomePage from "./HomePage";

const maplibreMock = vi.hoisted(() => ({
  clickCallbacks: [] as Array<(event: { lngLat: { lng: number; lat: number } }) => void>,
  flyTo: vi.fn(),
  mapRemove: vi.fn(),
  setLngLat: vi.fn(() => ({ addTo: vi.fn() })),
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
      setLngLat = maplibreMock.setLngLat;
      remove = maplibreMock.markerRemove;
    }
  }
}));

beforeEach(() => {
  maplibreMock.clickCallbacks.length = 0;
  sessionStorage.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe("HomePage", () => {
  it("envia geometria desenhada ao salvar", async () => {
    const fetchMock = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      if (init?.method === "POST") {
        return {
          ok: true,
          status: 201,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ id: "p1", name: "Fazenda Serra" })
        };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => []
      };
    });
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    for (const point of [
      [-43.9, -19.9],
      [-43.8, -19.9],
      [-43.8, -19.8]
    ]) {
      act(() => {
        maplibreMock.clickCallbacks.at(-1)?.({
          lngLat: { lng: point[0], lat: point[1] }
        });
      });
    }
    const form = screen.getByRole("region", { name: "Cadastro da propriedade" });
    fireEvent.change(within(form).getByLabelText("Nome"), {
      target: { value: "Fazenda Serra" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar propriedade" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/properties"),
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining("Polygon")
        })
      )
    );

    await waitFor(() => expect(screen.getByText("0 vértices")).toBeTruthy());
  });

  it("mantém a listagem com dados carregados ao desligar a camada de propriedades", async () => {
    const property = {
      id: "p1",
      owner_id: "u1",
      name: "Fazenda Serra",
      geometry: {
        type: "Polygon",
        coordinates: [[[-44, -20], [-43, -20], [-43, -19], [-44, -20]]]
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
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => [property]
    }));
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => expect(screen.getByText("Fazenda Serra")).toBeTruthy());
    const layers = screen.getByRole("region", { name: "Camadas" });
    const layerToggle = within(layers).getByLabelText("Propriedades");
    fireEvent.click(layerToggle);

    expect((layerToggle as HTMLInputElement).checked).toBe(false);
    const list = screen.getByRole("region", { name: "Propriedades" });
    expect(within(list).getByText("Fazenda Serra")).toBeTruthy();
    expect(within(list).queryByText("Nenhuma propriedade cadastrada.")).toBeNull();
  });

  it("mostra link de login e limpa o token em resposta 401", async () => {
    sessionStorage.setItem(TOKEN_KEY, "expirado");
    const fetchMock = vi.fn(async () => ({
      ok: false,
      status: 401,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ detail: "Não autorizado" })
    }));
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Sessão expirada");
    expect(
      within(alert).getByRole("link", { name: "Ir para login" }).getAttribute("href")
    ).toBe("/login");
    await waitFor(() => expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull());
  });

  it("não envia geometria com menos de três vértices", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => []
    }));
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    for (const point of [
      [-43.9, -19.9],
      [-43.8, -19.9]
    ]) {
      act(() => {
        maplibreMock.clickCallbacks.at(-1)?.({
          lngLat: { lng: point[0], lat: point[1] }
        });
      });
    }
    const form = screen.getByRole("region", { name: "Cadastro da propriedade" });
    fireEvent.change(within(form).getByLabelText("Nome"), {
      target: { value: "Fazenda Serra" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar propriedade" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Desenhe ao menos três vértices");
    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.stringContaining("/properties"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("exibe erro da criação em um único alerta", async () => {
    const fetchMock = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      if (init?.method === "POST") {
        return {
          ok: false,
          status: 500,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ detail: "Falha ao salvar" })
        };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => []
      };
    });
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Desenhar polígono" }));
    for (const point of [
      [-43.9, -19.9],
      [-43.8, -19.9],
      [-43.8, -19.8]
    ]) {
      act(() => {
        maplibreMock.clickCallbacks.at(-1)?.({
          lngLat: { lng: point[0], lat: point[1] }
        });
      });
    }
    const form = screen.getByRole("region", { name: "Cadastro da propriedade" });
    fireEvent.change(within(form).getByLabelText("Nome"), {
      target: { value: "Fazenda Serra" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar propriedade" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Falha ao salvar");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});
