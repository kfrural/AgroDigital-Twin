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
  it("mostra marca e link Entrar na casca pública", () => {
    renderApp("/login");

    expect(screen.getByText("AgroDigital Twin")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Entrar" })).toBeTruthy();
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

    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "ana@exemplo.local" }
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "segredo" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("link", { name: "Sair" })).toBeTruthy();
  });

  it("mostra a landing na rota inicial quando não há token", () => {
    renderApp("/");

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Toda a sua fazenda, entendida no mapa."
    );
    expect(screen.queryByText("Buscar localização")).toBeNull();
  });

  it("volta à landing quando a API responde 401", async () => {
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

    expect(
      await screen.findByRole("heading", { name: "Toda a sua fazenda, entendida no mapa." })
    ).toBeTruthy();
    expect(getToken()).toBeNull();
    expect(screen.queryByRole("link", { name: "Sair" })).toBeNull();
    expect(screen.getAllByRole("link", { name: "Entrar" }).length).toBeGreaterThan(0);
  });

  it("oferece cadastro na casca pública", () => {
    renderApp("/cadastro");

    expect(
      screen.getByRole("link", { name: "Quero acesso antecipado" }).getAttribute("href")
    ).toBe("/pre-registro");
    expect(screen.getByRole("heading", { name: "Crie sua conta" })).toBeTruthy();
  });

  it("oferece pré-registro sem criar conta", () => {
    renderApp("/pre-registro");

    expect(screen.getByRole("heading", { name: "Deixe seu contato" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Quero acesso antecipado" })).toBeTruthy();
    expect(screen.queryByLabelText("Senha")).toBeNull();
  });

  it("leva à seção Como funciona a partir de página pública", () => {
    renderApp("/cadastro");

    expect(
      screen.getByRole("link", { name: "Como funciona" }).getAttribute("href")
    ).toBe("/#como-funciona");
  });

  it("mantém um único cabeçalho com identidade e crédito no rodapé", () => {
    renderApp("/");

    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.getByText("AgroDigital Twin")).toBeTruthy();
    expect(screen.getAllByText(/representação digital de propriedades rurais/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/observações são apoio à decisão/i)).toBeTruthy();
    expect(screen.getByText(/Tipografia IBM Plex/i)).toBeTruthy();
    expect(screen.getByText(/© 2026 Karla Ferreira/i)).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "Marca AgroDigital Twin" }).length).toBeGreaterThan(0);
  });
});
