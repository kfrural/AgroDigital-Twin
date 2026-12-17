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
    expect(screen.getByText("Conferir o enquadramento")).toBeTruthy();
    expect(screen.getByText("Registrar o que existe dentro")).toBeTruthy();
    expect(screen.getByText("Acompanhar com contexto")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "O que entra no mapa, e o que não entra" })).toBeTruthy();
    expect(screen.getByText("OpenStreetMap / Overpass")).toBeTruthy();
  });

  it("deixa claro que observações não são diagnóstico", () => {
    renderLandingPage();

    expect(screen.getByText(/não substitui levantamento topográfico/i)).toBeTruthy();
    expect(screen.getByText(/não explicam causa sozinhos/i)).toBeTruthy();
    expect(
      screen.getByText(/Observação para apoiar campo, não diagnóstico automático/i)
    ).toBeTruthy();
  });

  it("rola até Como funciona quando a rota chega com a âncora", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    document.getElementById("como-funciona")?.remove();
    renderLandingPage("/#como-funciona");

    expect(scrollIntoView).toHaveBeenCalled();
  });
});
