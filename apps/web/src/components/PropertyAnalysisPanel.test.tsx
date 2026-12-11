import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { Property } from "@/types/api";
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

describe("PropertyAnalysisPanel", () => {
  it("mostra resumo e estado vazio de elementos", () => {
    render(
      <MemoryRouter>
        <PropertyAnalysisPanel property={property} elements={[]} terrain={null} indicators={[]} alerts={[]} propertyId={property.id} />
      </MemoryRouter>
    );
    expect(screen.getByText("Leitura do território")).toBeTruthy();
    expect(screen.getAllByText(/Nenhum elemento cadastrado/).length).toBeGreaterThan(0);
  });
});
