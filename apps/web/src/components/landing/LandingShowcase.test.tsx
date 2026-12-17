import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import LandingShowcase from "./LandingShowcase";
import { showcasePanels } from "./landingContent";

afterEach(cleanup);

describe("LandingShowcase", () => {
  it("troca de painel com seta e mantém aria-selected", () => {
    render(<LandingShowcase />);
    const first = screen.getByRole("tab", { name: "Perímetro" });
    expect(first.getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(first, { key: "ArrowDown" });

    expect(
      screen.getByRole("tab", { name: "Mapa 3D" }).getAttribute("aria-selected")
    ).toBe("true");
    expect(screen.getByRole("tabpanel").textContent).toContain("relevo");
  });

  it("todas as abas têm selo de simulação e legenda", () => {
    render(<LandingShowcase />);

    for (const panel of showcasePanels) {
      fireEvent.click(screen.getByRole("tab", { name: panel.tab }));
      expect(screen.getByRole("tabpanel").textContent).toMatch(/simulaç/i);
      expect(screen.getByRole("img", { name: panel.alt })).toBeTruthy();
    }
  });
});
