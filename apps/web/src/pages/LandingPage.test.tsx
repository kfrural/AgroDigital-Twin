import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LandingPage from "./LandingPage";

let originalScrollIntoView: typeof Element.prototype.scrollIntoView;

beforeEach(() => {
  originalScrollIntoView = Element.prototype.scrollIntoView;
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
  it("oferece cadastro e login na chamada principal", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "A propriedade rural, lida como território inteligente."
    );
    expect(
      screen.getByRole("link", { name: "Criar minha conta" }).getAttribute("href")
    ).toBe("/cadastro");
    expect(screen.getByRole("link", { name: "Entrar" }).getAttribute("href")).toBe(
      "/login"
    );
  });

  it("explica o ciclo previsto em sete marcos", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { name: "Como funciona" })).toBeTruthy();
    expect(screen.getAllByText("nesta fase")).toHaveLength(3);
    expect(screen.getAllByText("planejado")).toHaveLength(4);
  });

  it("mostra os recursos principais e o limite das observações", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { name: "Do contorno à decisão técnica" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Dados combinados com rastreabilidade total" })).toBeTruthy();
    for (const label of ["Perímetro e Área Precisos", "Gestão de Áreas Produtivas", "Sinais para Decisão Técnica"]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(screen.getByText(/não substitui levantamento topográfico/i)).toBeTruthy();
  });

  it("rola até Como funciona quando a rota chega com a âncora", () => {
    renderLandingPage("/#como-funciona");

    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });
});
