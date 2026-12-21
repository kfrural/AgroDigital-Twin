import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { Property, TerritoryElement } from "@/types/api";
import PropertyAnalysisPanel from "./PropertyAnalysisPanel";

const property: Property = {
  id: "p1",
  owner_id: "u1",
  name: "Fazenda Teste",
  geometry: { type: "Polygon", coordinates: [[[-44,-20],[-44,-20.1],[-43.9,-20.1],[-44,-20]]] },
  area_ha: 10,
  perimeter_m: 1000,
  municipality: "Belo Horizonte",
  state: "MG",
  fiscal_module_ha: null,
  size_class: null,
  activities: [],
  geometry_source: "manual",
  validation_status: "pending_confirmation",
  created_at: "2026-01-01T00:00:00Z",
  inferences: []
};

function elementFixture(id: string, validationStatus: string): TerritoryElement {
  return {
    id,
    property_id: property.id,
    source_id: null,
    category: "vegetation",
    name: `Elemento ${id}`,
    geometry: { type: "Polygon", coordinates: [[[-44,-20],[-44,-20.1],[-43.9,-20.1],[-44,-20]]] },
    attributes: {},
    confidence: null,
    detection_method: null,
    observed_at: null,
    validation_status: validationStatus,
    created_at: "2026-01-02T00:00:00Z"
  };
}

describe("PropertyAnalysisPanel", () => {
  it("mostra resumo e estado vazio de elementos", () => {
    render(
      <MemoryRouter>
        <PropertyAnalysisPanel property={property} elements={[]} terrain={null} indicators={[]} alerts={[]} />
      </MemoryRouter>
    );
    expect(screen.getByText("Leitura do território")).toBeTruthy();
    expect(screen.getAllByText(/Nenhum elemento cadastrado/).length).toBeGreaterThan(0);
  });

  it("conta como pendentes apenas as sugestões aguardando confirmação", () => {
    render(
      <MemoryRouter>
        <PropertyAnalysisPanel
          property={property}
          elements={[
            elementFixture("e1", "pending_confirmation"),
            elementFixture("e2", "confirmed"),
            elementFixture("e3", "corrected")
          ]}
          terrain={null}
          indicators={[]}
          alerts={[]}
        />
      </MemoryRouter>
    );

    expect(screen.getByText("Pendentes").parentElement?.textContent).toContain("1");
  });
});
