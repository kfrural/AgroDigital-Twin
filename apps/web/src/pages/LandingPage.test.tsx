import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import LandingPage from "./LandingPage";

function renderLandingPage() {
  render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>
  );
}

describe("LandingPage", () => {
  it("oferece cadastro e login na chamada principal", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Sua propriedade, organizada em uma folha."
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

  it("mostra os quatro elementos e o limite das observações", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { name: "O que fica na folha" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "O que é observação" })).toBeTruthy();
    for (const label of ["Casa", "Lago", "Lavoura", "Curral"]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(
      screen.getByText(/não substituem diagnóstico/i)
    ).toBeTruthy();
  });
});
