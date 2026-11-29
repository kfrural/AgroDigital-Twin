import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearToken, getToken, setToken } from "@/lib/auth";
import App from "./app/App";

vi.mock("maplibre-gl", () => {
  class MockMap {
    on(event: string, callback: () => void) {
      if (event === "load") {
        callback();
      }
    }
    addControl() {}
    addSource() {}
    addLayer() {}
    getLayer() {
      return true;
    }
    getSource() {
      return { setData: vi.fn() };
    }
    getStyle() {
      return { layers: [{ id: "osm" }] };
    }
    remove() {}
    off() {}
    flyTo() {}
    setLayoutProperty() {}
  }

  class MockNavigationControl {}

  class MockMarker {
    setLngLat() {
      return { addTo: () => this };
    }
    remove() {}
  }

  return {
    default: {
      Map: MockMap,
      NavigationControl: MockNavigationControl,
      Marker: MockMarker
    },
    Map: MockMap,
    NavigationControl: MockNavigationControl,
    Marker: MockMarker
  };
});

function renderApp(initialEntry: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      const body = url.includes("/auth/token")
        ? JSON.stringify({ access_token: "abc" })
        : JSON.stringify([]);
      return new Response(body, {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    })
  );
});

afterEach(() => {
  cleanup();
  clearToken();
  vi.clearAllMocks();
});

describe("App", () => {
  it("mostra marca e link Propriedades na casca", () => {
    renderApp("/login");

    expect(screen.getByText("AgroDigital Twin")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Propriedades" })).toBeTruthy();
  });

  it("oferece Entrar quando não há token", () => {
    renderApp("/login");

    expect(screen.getByRole("link", { name: "Entrar" })).toBeTruthy();
  });

  it("mostra Sair e limpa o token ao clicar", () => {
    setToken("abc");
    renderApp("/login");

    fireEvent.click(screen.getByRole("link", { name: "Sair" }));

    expect(getToken()).toBeNull();
    expect(screen.getByRole("link", { name: "Entrar" })).toBeTruthy();
  });

  it("atualiza a casca ao entrar e abrir a home", async () => {
    renderApp("/login");

    fireEvent.change(screen.getByLabelText("Usuário"), {
      target: { value: "ana" }
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "segredo" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("link", { name: "Sair" })).toBeTruthy();
  });

  it("renderiza a rota inicial sem quebrar", async () => {
    renderApp("/");

    expect(await screen.findByText("Buscar localização")).toBeTruthy();
  });

  it("mostra Entrar quando a API responde 401 sem trocar de rota", async () => {
    setToken("abc");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Unauthorized" }), {
          status: 401,
          headers: { "content-type": "application/json" }
        })
      )
    );

    renderApp("/");

    expect(await screen.findByRole("link", { name: "Ir para login" })).toBeTruthy();
    expect(getToken()).toBeNull();
    expect(screen.queryByRole("link", { name: "Sair" })).toBeNull();
    expect(screen.getByRole("link", { name: "Entrar" })).toBeTruthy();
  });
});
