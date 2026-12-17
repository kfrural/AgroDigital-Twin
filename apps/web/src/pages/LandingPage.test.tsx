import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import LandingPage from "./LandingPage";

const originalScrollIntoView = Element.prototype.scrollIntoView;

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  Element.prototype.scrollIntoView = originalScrollIntoView;
});

function renderLandingPage(initialEntry = "/") {
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LandingPage />
    </MemoryRouter>
  );
}

describe("LandingPage", () => {
  it("apresenta a proposta com chamadas para cadastro e login", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "O mapa da fazenda, com medida e memória."
    );
    const cadastroLinks = screen.getAllByRole("link", { name: "Criar conta" });
    expect(cadastroLinks.length).toBeGreaterThan(0);
    expect(cadastroLinks[0]?.getAttribute("href")).toBe("/cadastro");
    expect(screen.getByRole("link", { name: "Entrar" }).getAttribute("href")).toBe(
      "/login"
    );
  });

  it("mostra o fluxo, as fontes e os limites do produto", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { name: "Quatro passos, sem pular o básico" })).toBeTruthy();
    expect(screen.getByText("Desenhar o perímetro")).toBeTruthy();
    expect(screen.getByText("Confirmar contexto")).toBeTruthy();
    expect(screen.getByText("Montar as camadas")).toBeTruthy();
    expect(screen.getByText("Acompanhar e exportar")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "O que entra no mapa, e o que não entra" })).toBeTruthy();
    expect(screen.getByText("OpenStreetMap / Overpass")).toBeTruthy();
  });

  it("explica uso para engenheiros e deixa limites claros", () => {
    renderLandingPage();

    expect(screen.getByText("Engenheiro agrônomo")).toBeTruthy();
    expect(screen.getByText("Engenheiro cartógrafo / geoprocessamento")).toBeTruthy();
    expect(screen.getByText(/não substitui levantamento topográfico/i)).toBeTruthy();
    expect(screen.getByText(/não identificam causa sem verificação em campo/i)).toBeTruthy();
    expect(
      screen.getByLabelText("Representação de mapa e modelo tridimensional de uma propriedade rural")
    ).toBeTruthy();
  });

  it("mostra a identidade e os créditos no rodapé", () => {
    renderLandingPage();

    expect(screen.getAllByText(/representação digital de propriedades rurais/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/observações são apoio à decisão/i)).toBeTruthy();
    expect(screen.getByText(/Tipografia IBM Plex/i)).toBeTruthy();
    expect(screen.getByText(/© 2026 Karla Ferreira/i)).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "Marca AgroDigital Twin" }).length).toBeGreaterThan(0);
  });

  it("rola até Como funciona quando a rota chega com a âncora", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    document.getElementById("como-funciona")?.remove();
    renderLandingPage("/#como-funciona");

    expect(scrollIntoView).toHaveBeenCalled();
  });
});
