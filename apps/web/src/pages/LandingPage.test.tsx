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
  it("apresenta a chamada para abrir a propriedade", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Seu terreno, lido no detalhe."
    );
    expect(
      screen.getByRole("link", { name: "Abrir meu terreno" }).getAttribute("href")
    ).toBe("/login");
  });

  it("mostra os quatro elementos acompanhados", () => {
    renderLandingPage();

    for (const label of ["Casa", "Lago", "Lavoura", "Curral"]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it("explica que observações não substituem diagnóstico", () => {
    renderLandingPage();

    expect(
      screen.getByText("Observações apoiam decisões; não substituem diagnóstico.")
    ).toBeTruthy();
  });

  it("expõe a folha de levantamento como imagem acessível", () => {
    renderLandingPage();

    expect(
      screen.getByRole("img", {
        name: /folha de levantamento com casa, lago, lavoura e curral/i
      })
    ).toBeTruthy();
  });
});
