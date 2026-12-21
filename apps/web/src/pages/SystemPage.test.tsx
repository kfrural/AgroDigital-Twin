import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import SystemPage from "./SystemPage";
import { showcasePanels } from "@/components/landing/landingContent";

afterEach(cleanup);

describe("SystemPage", () => {
  it("mostra todos os módulos com explicação e exemplo visual", () => {
    render(
      <MemoryRouter>
        <SystemPage />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Cada módulo");
    expect(screen.getByRole("heading", { name: "Perímetro e base satélite" })).toBeTruthy();

    for (const panel of showcasePanels) {
      expect(screen.getByRole("img", { name: panel.alt })).toBeTruthy();
    }

    expect(screen.getAllByText(/Simulação/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Quero acesso antecipado" }).getAttribute("href")).toBe("/pre-registro");
  });
});
