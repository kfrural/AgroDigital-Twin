import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import HelpPage from "./HelpPage";

describe("HelpPage", () => {
  it("apresenta o passo a passo e liga para propriedades", () => {
    render(
      <MemoryRouter>
        <HelpPage />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: "Como usar o AgroDigital Twin" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Passo a passo" })).toBeTruthy();
    expect(screen.getByText("Os dados simulados podem ser confundidos com dados reais?")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Criar propriedade" }).getAttribute("href")).toBe("/propriedades/nova");
    expect(screen.getByText(/Não substitui levantamento topográfico/)).toBeTruthy();
  });
});
