import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { TerritoryElement } from "@/types/api";
import ElementList from "./ElementList";

function elementFixture(overrides: Partial<TerritoryElement> = {}): TerritoryElement {
  return {
    id: "e1",
    property_id: "p1",
    source_id: null,
    category: "casa",
    name: "Casa principal",
    geometry: { type: "Point", coordinates: [-43.935, -19.915] },
    attributes: {},
    confidence: null,
    detection_method: "manual",
    observed_at: null,
    validation_status: "validated",
    created_at: "2026-11-28T00:00:00Z",
    ...overrides
  };
}

describe("ElementList", () => {
  it("exibe 'Registrado por' apenas quando o elemento tem created_by", () => {
    render(
      <ElementList
        elements={[
          elementFixture({ created_by: "produtor@exemplo.com" }),
          elementFixture({ id: "e2", created_by: undefined })
        ]}
        emptyMessage="Nenhum elemento."
        confirmingDeleteId={null}
        onEdit={() => {}}
        onDelete={() => {}}
        onConfirmDelete={() => {}}
        onCancelDelete={() => {}}
      />
    );

    expect(screen.getByText("Registrado por")).toBeTruthy();
    expect(screen.getByText("produtor@exemplo.com")).toBeTruthy();
  });
});
