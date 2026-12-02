import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import SurveySheet from "./SurveySheet";

describe("SurveySheet", () => {
  it("amplia a folha com coordenadas e legenda de levantamento", () => {
    render(<SurveySheet />);

    expect(
      screen.getByRole("img", {
        name: /folha de levantamento com casa, lago, lavoura e curral/i
      })
    ).toBeTruthy();
    expect(screen.getByText("E 600")).toBeTruthy();
    expect(screen.getByText("N 480")).toBeTruthy();
    expect(screen.getByText("FOLHA 01 · LEVANTAMENTO")).toBeTruthy();
    expect(screen.getByText("1:5.000")).toBeTruthy();
  });
});
