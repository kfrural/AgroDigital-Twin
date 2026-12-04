import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Property, TerritoryElement } from "@/types/api";
import PropertyDrawingViewer from "./PropertyDrawingViewer";

const POLYGON: Property["geometry"] = {
  type: "Polygon",
  coordinates: [
    [
      [-43.94, -19.92],
      [-43.93, -19.92],
      [-43.93, -19.91],
      [-43.94, -19.91],
      [-43.94, -19.92]
    ]
  ]
};

const COLLINEAR: Property["geometry"] = {
  type: "Polygon",
  coordinates: [
    [
      [-43.94, -19.92],
      [-43.93, -19.92],
      [-43.92, -19.92],
      [-43.94, -19.92]
    ]
  ]
};

function propertyFixture(geometry: Property["geometry"] = POLYGON): Property {
  return {
    id: "p1",
    owner_id: "u1",
    name: "Fazenda Serra",
    geometry,
    area_ha: 12.3,
    perimeter_m: 1500,
    municipality: "Santa Bárbara",
    state: "MG",
    fiscal_module_ha: 10,
    size_class: "pequena",
    activities: ["pecuaria"],
    geometry_source: "user_drawing",
    validation_status: "validated",
    created_at: "2026-11-28T00:00:00Z",
    inferences: []
  };
}

function pointElement(): TerritoryElement {
  return {
    id: "e1",
    property_id: "p1",
    source_id: null,
    category: "casa",
    name: "Casa principal",
    geometry: { type: "Point", coordinates: [-43.935, -19.915] },
    attributes: {},
    confidence: 0.8,
    detection_method: "manual",
    observed_at: null,
    validation_status: "validated",
    created_at: "2026-11-28T00:00:00Z"
  };
}

function polygonElement(): TerritoryElement {
  return {
    id: "e2",
    property_id: "p1",
    source_id: null,
    category: "lago",
    name: "Lago do fundo",
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [-43.938, -19.918],
          [-43.936, -19.918],
          [-43.936, -19.916],
          [-43.938, -19.916],
          [-43.938, -19.918]
        ]
      ]
    },
    attributes: {},
    confidence: null,
    detection_method: "manual",
    observed_at: null,
    validation_status: "pending",
    created_at: "2026-11-28T00:00:00Z"
  };
}

describe("PropertyDrawingViewer", () => {
  it("renderiza perímetro e elementos da propriedade", () => {
    const { container } = render(
      <PropertyDrawingViewer
        property={propertyFixture()}
        elements={[pointElement(), polygonElement()]}
      />
    );

    expect(
      screen.getByLabelText("Desenho da propriedade Fazenda Serra")
    ).toBeTruthy();
    expect(screen.getByText("Casa principal")).toBeTruthy();
    expect(screen.getByText("Lago do fundo")).toBeTruthy();
    expect(container.querySelector('path[fill="#2E5D43"]')).toBeTruthy();
    expect(container.querySelector("circle")).toBeTruthy();
  });

  it("amplia com o botão de zoom e enquadra com fit", async () => {
    render(<PropertyDrawingViewer property={propertyFixture()} elements={[]} />);
    const svg = screen.getByLabelText("Desenho da propriedade Fazenda Serra");
    const initialViewBox = svg.getAttribute("viewBox");

    fireEvent.click(screen.getByRole("button", { name: "Aumentar zoom" }));
    const zoomedViewBox = svg.getAttribute("viewBox");
    expect(zoomedViewBox).not.toBe(initialViewBox);

    fireEvent.click(screen.getByRole("button", { name: "Diminuir zoom" }));
    expect(svg.getAttribute("viewBox")).not.toBe(zoomedViewBox);

    fireEvent.click(screen.getByRole("button", { name: "Enquadrar desenho" }));
    await waitFor(() => expect(svg.getAttribute("viewBox")).toBe(initialViewBox), {
      timeout: 5000
    });
  });

  it("fit não quebra com elemento ponto único", async () => {
    render(
      <PropertyDrawingViewer property={propertyFixture()} elements={[pointElement()]} />
    );

    fireEvent.click(screen.getByRole("button", { name: "Enquadrar desenho" }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Enquadrar desenho" })
      ).toBeTruthy()
    );
  });

  it("fit não quebra com geometria degenerada", async () => {
    render(
      <PropertyDrawingViewer property={propertyFixture(COLLINEAR)} elements={[]} />
    );

    fireEvent.click(screen.getByRole("button", { name: "Aumentar zoom" }));
    fireEvent.click(screen.getByRole("button", { name: "Enquadrar desenho" }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Enquadrar desenho" })
      ).toBeTruthy()
    );
  });

  it("filtra elementos por categoria e alterna rótulos", () => {
    render(
      <PropertyDrawingViewer
        property={propertyFixture()}
        elements={[pointElement(), polygonElement()]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Lago (1)" }));
    expect(screen.queryByText("Casa principal")).toBeNull();
    expect(screen.getByText("Lago do fundo")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Todos (2)" }));
    expect(screen.getByText("Casa principal")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Ocultar rótulos" }));
    expect(screen.queryByText("Casa principal")).toBeNull();
    expect(screen.queryByText("Lago do fundo")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Mostrar rótulos" }));
    expect(screen.getByText("Casa principal")).toBeTruthy();
  });

  it("seleciona elemento ao clicar e responde a atalhos de teclado", () => {
    const onSelectElement = vi.fn();
    const { container } = render(
      <PropertyDrawingViewer
        property={propertyFixture()}
        elements={[pointElement(), polygonElement()]}
        selectedElementId="e1"
        onSelectElement={onSelectElement}
      />
    );

    const svg = screen.getByLabelText("Desenho da propriedade Fazenda Serra");
    const initialViewBox = svg.getAttribute("viewBox");

    const lagoPath = container.querySelector('path[fill="#2E5D43"]');
    expect(lagoPath).toBeTruthy();
    if (lagoPath) {
      fireEvent.click(lagoPath);
    }
    expect(onSelectElement).toHaveBeenCalledWith(
      expect.objectContaining({ id: "e2", name: "Lago do fundo" })
    );

    fireEvent.keyDown(svg, { key: "+" });
    expect(svg.getAttribute("viewBox")).not.toBe(initialViewBox);

    fireEvent.keyDown(svg, { key: "Escape" });
    expect(onSelectElement).toHaveBeenLastCalledWith(null);
  });
});
