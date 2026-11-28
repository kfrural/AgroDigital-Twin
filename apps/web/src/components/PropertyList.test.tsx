import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { PropertyFilters } from "@/hooks/useProperties";
import type { Property } from "@/types/api";
import PropertyList from "./PropertyList";

const properties = [
  {
    id: "p1",
    name: "Fazenda Serra",
    municipality: "Santa Barbara",
    state: "MG",
    area_ha: 12.3,
    activities: ["pecuaria"]
  }
] as Property[];

describe("PropertyList", () => {
  it("filtra propriedades por nome", () => {
    const onFilterChange = vi.fn();
    const filters: PropertyFilters = {};

    render(
      <MemoryRouter>
        <PropertyList
          properties={properties}
          filters={filters}
          onFilterChange={onFilterChange}
        />
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Serra" }
    });

    expect(onFilterChange).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Serra" })
    );
  });

  it("filtra propriedades por classe", () => {
    const onFilterChange = vi.fn();
    const filters: PropertyFilters = {};

    render(
      <MemoryRouter>
        <PropertyList
          properties={properties}
          filters={filters}
          onFilterChange={onFilterChange}
        />
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText("Classe"), {
      target: { value: "media" }
    });

    expect(onFilterChange).toHaveBeenCalledWith(
      expect.objectContaining({ size_class: "media" })
    );
  });

  it("abre o detalhe da propriedade", () => {
    render(
      <MemoryRouter>
        <PropertyList properties={properties} filters={{}} onFilterChange={vi.fn()} />
      </MemoryRouter>
    );

    const link = screen.getByRole("link", { name: /Fazenda Serra/ });
    expect(link.getAttribute("href")).toBe("/propriedades/p1");
  });
});
