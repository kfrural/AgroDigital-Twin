import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { SpectralIndexOutput } from "@/types/api";
import SpectralIndices from "./SpectralIndices";

function spectralIndexFixture(overrides: Partial<SpectralIndexOutput> = {}): SpectralIndexOutput {
  return {
    code: "NDVI",
    value: 0.65,
    unit: "ratio",
    method: "NDVI_sentinel2_zonal_mean",
    pixel_count: 1000,
    valid_pixel_count: 950,
    computed_at: "2026-12-21T12:00:00Z",
    ...overrides
  };
}

describe("SpectralIndices", () => {
  it("não renderiza quando não há índices", () => {
    const { container } = render(<SpectralIndices indices={[]} />);
    expect(container.querySelector(".spectral-indices")).toBeNull();
  });

  it("renderiza NDVI e NDWI com valor e método", () => {
    render(
      <SpectralIndices
        indices={[
          spectralIndexFixture({ code: "NDVI", value: 0.72 }),
          spectralIndexFixture({ code: "NDWI", value: 0.31 })
        ]}
      />
    );

    expect(screen.getByText("NDVI")).toBeTruthy();
    expect(screen.getByText("NDWI")).toBeTruthy();
    expect(screen.getByText("0,72")).toBeTruthy();
    expect(screen.getByText("0,31")).toBeTruthy();
    expect(screen.getAllByText("NDVI_sentinel2_zonal_mean")).toHaveLength(2);
    expect(screen.getByText(/Índice de vegetação/)).toBeTruthy();
    expect(screen.getByText(/Índice de água/)).toBeTruthy();
  });

  it("mostra traço quando o valor é nulo", () => {
    render(
      <SpectralIndices
        indices={[
          spectralIndexFixture({ code: "NDVI", value: null })
        ]}
      />
    );

    expect(screen.getByText("NDVI")).toBeTruthy();
    expect(screen.getByText("—")).toBeTruthy();
  });
});
