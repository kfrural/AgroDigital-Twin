import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PropertyForm from "./PropertyForm";

describe("PropertyForm", () => {
  it("normaliza rótulos legados de atividades para os códigos canônicos", () => {
    render(
      <PropertyForm
        initialActivities={["Agricultura", "pecuaria", "Mista"]}
        perimeterPoints={3}
        onSubmit={() => {}}
      />
    );

    expect((screen.getByLabelText("Agricultura") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Pecuária") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Mista") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Hortifruti") as HTMLInputElement).checked).toBe(false);
  });

  it("descarta atividades desconhecidas ao enviar o formulário", () => {
    let submittedActivities: string[] | undefined;
    render(
      <PropertyForm
        initialActivities={["Agricultura", "Soja", "Mista"]}
        perimeterPoints={3}
        onSubmit={(values) => {
          submittedActivities = values.activities;
        }}
      />
    );

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Fazenda Serra" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar propriedade" }));

    expect(submittedActivities).toEqual(["agricultura", "mista"]);
  });

  it("normaliza origem de geometria legada ou desconhecida para desenho do produtor", () => {
    let submittedSource: string | undefined;
    render(
      <PropertyForm
        initialGeometrySource="levantamento_antigo"
        perimeterPoints={3}
        onSubmit={(values) => {
          submittedSource = values.geometrySource;
        }}
      />
    );

    const select = screen.getByLabelText("Origem da geometria") as HTMLSelectElement;
    expect(select.value).toBe("user_drawing");

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Fazenda Serra" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar propriedade" }));

    expect(submittedSource).toBe("user_drawing");
  });
});
