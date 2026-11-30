import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ProcessTrail from "./ProcessTrail";

describe("ProcessTrail", () => {
  it("mostra o ciclo previsto com estados honestos e acessíveis", () => {
    render(<ProcessTrail />);

    expect(
      screen.getByRole("list", {
        name: /delimitação nesta fase.*apoio à decisão nesta fase/i
      })
    ).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(7);
    for (const label of [
      "Delimitação",
      "Interpretação",
      "Validação",
      "Enriquecimento",
      "Monitoramento",
      "Análise",
      "Apoio à decisão"
    ]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByText("nesta fase")).toHaveLength(3);
    expect(screen.getAllByText("planejado")).toHaveLength(4);
  });
});
