import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ElementAttributeFields from "./ElementAttributeFields";

describe("ElementAttributeFields", () => {
  it("não renderiza campos para categoria sem atributos específicos", () => {
    render(
      <ElementAttributeFields
        category="road"
        attributes={{}}
        onAttributesChange={() => {}}
      />
    );
    expect(screen.queryByLabelText("Tipo de infraestrutura")).toBeNull();
    expect(screen.queryByLabelText("Cultura")).toBeNull();
  });

  it("renderiza campo de cultura para lavoura", () => {
    render(
      <ElementAttributeFields
        category="lavoura"
        attributes={{}}
        onAttributesChange={() => {}}
      />
    );
    expect(screen.getByLabelText("Cultura")).toBeTruthy();
  });

  it("renderiza campos de pasto e animais para pasture-fence", () => {
    render(
      <ElementAttributeFields
        category="pasture-fence"
        attributes={{}}
        onAttributesChange={() => {}}
      />
    );
    expect(screen.getByLabelText("Tipo de pasto")).toBeTruthy();
    expect(screen.getByLabelText("Quantidade de animais")).toBeTruthy();
  });

  it("renderiza tipo de recurso hídrico para agua ponto", () => {
    render(
      <ElementAttributeFields
        category="water-point"
        attributes={{}}
        onAttributesChange={() => {}}
      />
    );
    expect(screen.getByLabelText("Tipo de recurso hídrico")).toBeTruthy();
  });

  it("chama onAttributesChange ao selecionar cultura", () => {
    const onChange = vi.fn();
    render(
      <ElementAttributeFields
        category="lavoura"
        attributes={{}}
        onAttributesChange={onChange}
      />
    );
    fireEvent.change(screen.getByLabelText("Cultura"), {
      target: { value: "soja" }
    });
    expect(onChange).toHaveBeenCalledWith({ culture: "soja" });
  });

  it("chama onAttributesChange ao digitar quantidade de animais", () => {
    const onChange = vi.fn();
    render(
      <ElementAttributeFields
        category="paddock"
        attributes={{}}
        onAttributesChange={onChange}
      />
    );
    fireEvent.change(screen.getByLabelText("Quantidade de animais"), {
      target: { value: "50" }
    });
    expect(onChange).toHaveBeenCalledWith({ animal_count: 50 });
  });
});
