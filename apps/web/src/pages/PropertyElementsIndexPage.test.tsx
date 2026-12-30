import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PropertyElementsIndexPage from "./PropertyElementsIndexPage";

function jsonResponse(payload: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => payload
  };
}

function propertyFixture() {
  return {
    id: "p1",
    owner_id: "u1",
    name: "Fazenda Serra",
    geometry: {
      type: "Polygon",
      coordinates: [[[-44, -20], [-43, -20], [-43, -19], [-44, -19], [-44, -20]]]
    },
    area_ha: 12.3,
    perimeter_m: 1500,
    municipality: "Belo Horizonte",
    state: "MG",
    fiscal_module_ha: null,
    size_class: null,
    activities: ["agricultura"],
    geometry_source: "user_drawing",
    validation_status: "validated",
    created_at: "2026-11-28T00:00:00Z",
    inferences: []
  };
}

function elementFixture(id: string, category: string) {
  return {
    id,
    property_id: "p1",
    source_id: "manual",
    category,
    name: category,
    geometry: { type: "Point", coordinates: [-43.935, -19.915] },
    attributes: {},
    confidence: null,
    detection_method: "manual",
    observed_at: null,
    validation_status: "validated",
    created_at: "2026-11-27T12:01:00Z"
  };
}

describe("PropertyElementsIndexPage", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("/properties/p1/elements")) {
          return jsonResponse([
            elementFixture("e1", "casa"),
            elementFixture("e2", "casa"),
            elementFixture("e3", "lago")
          ]);
        }
        if (url.includes("/properties/p1")) {
          return jsonResponse(propertyFixture());
        }
        return jsonResponse([]);
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lista todas as categorias com contagens e links", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, structuralSharing: false } }
    });

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/propriedades/p1/elementos"]}>
          <Routes>
            <Route path="/propriedades/:id/elementos" element={<PropertyElementsIndexPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByRole("heading", { name: "Elementos da propriedade" })).toBeTruthy();
    expect(screen.getByText("2 registros")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Casa/ }).getAttribute("href")).toBe("/propriedades/p1/elementos/casa");
    expect(screen.getByRole("link", { name: /Vegetação/ }).getAttribute("href")).toBe("/propriedades/p1/elementos/vegetation");
    expect(screen.getByRole("link", { name: /Corpo d'água/ }).getAttribute("href")).toBe("/propriedades/p1/elementos/waterbody");
  });
});
