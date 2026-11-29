import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { PropertyFilters } from "@/hooks/useProperties";
import type { Property } from "@/types/api";
import PropertyList from "./PropertyList";

function propertyFixture(): Property {
  return {
    id: "p1",
    owner_id: "u1",
    name: "Fazenda Serra",
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [-44, -20],
          [-43, -20],
          [-43, -19],
          [-44, -20]
        ]
      ]
    },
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

function renderList(
  filters: PropertyFilters = {},
  onFilterChange = vi.fn()
) {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route
          path="/"
          element={
            <PropertyList
              properties={[propertyFixture()]}
              filters={filters}
              onFilterChange={onFilterChange}
            />
          }
        />
        <Route path="/propriedades/p1" element={<div>Detalhe da propriedade</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("PropertyList", () => {
  it("mostra nome, município, estado, classe e área em hectares", () => {
    renderList();

    expect(screen.getByText("Fazenda Serra")).toBeTruthy();
    expect(screen.getByText("Santa Bárbara · MG")).toBeTruthy();
    expect(screen.getByText("Classe: pequena")).toBeTruthy();
    expect(screen.getByText("12,30 ha")).toBeTruthy();
  });

  it("abre a propriedade pelo botão Abrir", async () => {
    renderList();

    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));

    expect(await screen.findByText("Detalhe da propriedade")).toBeTruthy();
  });

  it("envia filtros de nome, município, estado e classe", () => {
    const onFilterChange = vi.fn();
    renderList({}, onFilterChange);

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Serra" } });
    fireEvent.change(screen.getByLabelText("Município"), {
      target: { value: "Santa Bárbara" }
    });
    fireEvent.change(screen.getByLabelText("Estado"), { target: { value: "mg" } });
    fireEvent.change(screen.getByLabelText("Classe"), { target: { value: "pequena" } });

    expect(onFilterChange).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Serra" })
    );
    expect(onFilterChange).toHaveBeenCalledWith(
      expect.objectContaining({ municipality: "Santa Bárbara" })
    );
    expect(onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ state: "MG" }));
    expect(onFilterChange).toHaveBeenCalledWith(
      expect.objectContaining({ size_class: "pequena" })
    );
  });
});
