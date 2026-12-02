import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PropertyForm from "./PropertyForm";

describe("PropertyForm", () => {
  it("envia nome, atividades, origem, município e estado no cadastro", () => {
    const onSubmit = vi.fn();
    render(
      <PropertyForm
        perimeterPoints={3}
        submitLabel="Cadastrar propriedade"
        onSubmit={onSubmit}
      />
    );

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Fazenda Serra" }
    });
    fireEvent.click(screen.getByLabelText("Agricultura"));
    fireEvent.change(screen.getByLabelText("Município da propriedade"), {
      target: { value: "Santa Bárbara" }
    });
    fireEvent.change(screen.getByLabelText("Estado da propriedade"), {
      target: { value: "MG" }
    });
    fireEvent.change(screen.getByLabelText("Origem da geometria"), {
      target: { value: "survey" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar propriedade" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Fazenda Serra",
        activities: ["agricultura"],
        geometry_source: "survey",
        municipality: "Santa Bárbara",
        state: "MG",
        perimeterPoints: 3
      })
    );
  });

  it("preserva atividades e origem desconhecidas ao editar apenas o nome", () => {
    const onSubmit = vi.fn();
    render(
      <PropertyForm
        initialActivities={["Agricultura", "Soja"]}
        initialGeometrySource="levantamento_antigo"
        perimeterPoints={4}
        onSubmit={onSubmit}
      />
    );

    expect((screen.getByLabelText("Agricultura") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Soja") as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText("Pecuária") as HTMLInputElement).checked).toBe(false);
    expect((screen.getByLabelText("Origem da geometria") as HTMLSelectElement).value).toBe(
      "levantamento_antigo"
    );

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Sítio Novo" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar propriedade" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Sítio Novo",
        activities: ["agricultura", "Soja"],
        geometry_source: "levantamento_antigo"
      })
    );
  });
});
