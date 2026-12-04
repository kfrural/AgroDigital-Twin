import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Property } from "@/types/api";
import PropertyGalleryPage from "./PropertyGalleryPage";

const originalFetch = globalThis.fetch;

function propertyFixture(): Property {
  return {
    id: "p1",
    owner_id: "u1",
    name: "Fazenda Serra",
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [-43.9, -19.9],
          [-43.8, -19.9],
          [-43.8, -19.8],
          [-43.9, -19.9]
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

function renderGallery(payload: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "content-type": "application/json" }
        })
    )
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PropertyGalleryPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
  vi.clearAllMocks();
});

describe("PropertyGalleryPage", () => {
  it("mostra propriedades em cards e o card de nova propriedade", async () => {
    renderGallery([propertyFixture()]);

    expect(
      await screen.findByRole("link", { name: /Fazenda Serra/i })
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /Nova propriedade/i })
    ).toBeTruthy();
  });

  it("não inicia com o mapa dominante", async () => {
    renderGallery([propertyFixture()]);
    expect(screen.queryByTestId("map-property-count")).toBeNull();
  });

  it("mostra estado vazio com convite para criar", async () => {
    renderGallery([]);

    expect(
      await screen.findByRole("link", { name: /Nova propriedade/i })
    ).toBeTruthy();
    expect(
      await screen.findByText(/Nenhuma propriedade cadastrada/i)
    ).toBeTruthy();
  });
});
