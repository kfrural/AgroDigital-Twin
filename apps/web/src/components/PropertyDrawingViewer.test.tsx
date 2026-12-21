import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Property, TerrainSnapshot, TerritoryElement } from "@/types/api";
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

function terrainFixture(
  overrides: Partial<TerrainSnapshot> = {}
): TerrainSnapshot {
  return {
    property_id: "p1",
    status: "ok",
    stale: false,
    generated_at: "2026-12-04T12:00:00Z",
    sources: [
      {
        name: "OpenStreetMap via Overpass",
        url: "https://overpass-api.de/api/interpreter",
        license: "ODbL",
        fetched_at: "2026-12-04T12:00:00Z",
        method: "api"
      }
    ],
    topography: {
      samples: [
        {
          longitude: -43.94,
          latitude: -19.92,
          elevation_m: 612
        },
        {
          longitude: -43.93,
          latitude: -19.91,
          elevation_m: 640
        }
      ],
      min_elevation_m: 612,
      max_elevation_m: 640,
      mean_elevation_m: 626,
      relief_m: 28,
      method: "amostragem de vertices e centroide",
      validation_status: "derived"
    },
    vegetation: {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          id: "way/1",
          properties: {
            osm_id: 1,
            tags: { natural: "wood", name: "Mata ciliar" }
          },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [-43.939, -19.919],
                [-43.937, -19.919],
                [-43.937, -19.917],
                [-43.939, -19.917],
                [-43.939, -19.919]
              ]
            ]
          }
        }
      ]
    },
    water: {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          id: "node/2",
          properties: {
            osm_id: 2,
            tags: { natural: "water", name: "Nascente" }
          },
          geometry: {
            type: "Point",
            coordinates: [-43.936, -19.916]
          }
        }
      ]
    },
    limitations: ["OpenStreetMap pode não cobrir toda a propriedade."],
    ...overrides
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

  it("desenha vegetação, água e topografia e mantém vértices ocultos", () => {
    const { container } = render(
      <PropertyDrawingViewer
        property={propertyFixture()}
        elements={[]}
        terrain={terrainFixture()}
      />
    );

    expect(screen.getByText("Mata ciliar")).toBeTruthy();
    expect(container.querySelector('path[fill="#4f7d4a"]')).toBeTruthy();
    expect(container.querySelector('circle[fill="#3d6f9e"]')).toBeTruthy();
    expect(screen.getAllByText("612 m").length).toBeGreaterThan(0);
    expect(container.querySelector(".drawing-terrain-elevation")).toBeTruthy();
    expect(container.querySelectorAll('[data-testid="property-vertex"]')).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Mostrar vértices" }));
    expect(container.querySelectorAll('[data-testid="property-vertex"]')).toHaveLength(
      4
    );
    expect(screen.getByRole("button", { name: "Ocultar vértices" })).toBeTruthy();

    const svg = screen.getByLabelText("Desenho da propriedade Fazenda Serra");
    fireEvent.click(screen.getByRole("button", { name: "Topografia (2)" }));
    expect(within(svg).queryByText("612 m")).toBeNull();
    expect(within(svg).queryByText("640 m")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Vegetação (1)" }));
    expect(within(svg).queryByText("Mata ciliar")).toBeNull();
  });

  it("não desenha topografia quando o dado está indisponível", () => {
    const { container } = render(
      <PropertyDrawingViewer
        property={propertyFixture()}
        elements={[]}
        terrain={terrainFixture({ topography: null, status: "partial" })}
      />
    );

    expect(screen.getByText(/Topografia indisponível/)).toBeTruthy();
    expect(container.querySelector(".drawing-terrain-elevation")).toBeNull();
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

    fireEvent.click(screen.getByRole("button", { name: "Enquadrar tudo" }));
    await waitFor(() => expect(svg.getAttribute("viewBox")).toBe(initialViewBox), {
      timeout: 5000
    });
  });

  it("fit não quebra com elemento ponto único", async () => {
    render(
      <PropertyDrawingViewer property={propertyFixture()} elements={[pointElement()]} />
    );

    fireEvent.click(screen.getByRole("button", { name: "Enquadrar tudo" }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Enquadrar tudo" })
      ).toBeTruthy()
    );
  });

  it("fit não quebra com geometria degenerada", async () => {
    render(
      <PropertyDrawingViewer property={propertyFixture(COLLINEAR)} elements={[]} />
    );

    fireEvent.click(screen.getByRole("button", { name: "Aumentar zoom" }));
    fireEvent.click(screen.getByRole("button", { name: "Enquadrar tudo" }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Enquadrar tudo" })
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

  it("mostra a legenda da área tipo quando areaType é paddock", () => {
    render(
      <PropertyDrawingViewer
        property={propertyFixture()}
        elements={[polygonElement()]}
        areaType="paddock"
      />
    );

    expect(screen.getByText("Piquete")).toBeTruthy();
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
