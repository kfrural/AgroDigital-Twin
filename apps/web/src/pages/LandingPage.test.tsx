import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import PublicHeader from "@/components/public/PublicHeader";
import LandingPage from "./LandingPage";

const originalScrollIntoView = Element.prototype.scrollIntoView;

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  Element.prototype.scrollIntoView = originalScrollIntoView;
  cleanup();
});

function renderLandingPage(initialEntry = "/") {
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LandingPage />
    </MemoryRouter>
  );
}

describe("LandingPage", () => {
  it("vende a proposta e direciona para pré-registro e página do sistema", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
      "Toda a sua fazenda, entendida no mapa"
    );
    const ctas = screen.getAllByRole("link", { name: "Quero acesso antecipado" });
    expect(ctas.length).toBeGreaterThan(0);
    expect(ctas[0]?.getAttribute("href")).toBe("/pre-registro");
    expect(
      screen.getByRole("link", { name: "Conheça o sistema" }).getAttribute("href")
    ).toBe("/sistema");
    expect(screen.queryByRole("link", { name: "Criar conta" })).toBeNull();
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
  });

  it("oferece pré-registro e página do sistema no cabeçalho público", () => {
    render(
      <MemoryRouter>
        <PublicHeader />
      </MemoryRouter>
    );

    expect(
      screen.getByRole("link", { name: "Conheça o sistema" }).getAttribute("href")
    ).toBe("/sistema");
    expect(
      screen.getByRole("link", { name: "Quero acesso antecipado" }).getAttribute("href")
    ).toBe("/pre-registro");
  });

  it("rola até Como funciona quando a rota chega com a âncora", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    renderLandingPage("/#como-funciona");

    expect(scrollIntoView).toHaveBeenCalled();
  });
});
