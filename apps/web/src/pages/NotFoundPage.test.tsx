import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import NotFoundPage from "./NotFoundPage";

describe("NotFoundPage", () => {
  it("explica o erro e oferece caminhos de volta", () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: "Essa página não existe." })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ir para o início" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Conheça o sistema" })).toBeTruthy();
  });
});
