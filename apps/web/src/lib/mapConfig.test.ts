import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("mapConfig", () => {
  it("usa a URL padrão da Esri quando VITE_SATELLITE_TILE_URL não está definida", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_SATELLITE_TILE_URL", "");
    const { getSatelliteTileUrl } = await import("./mapConfig");

    expect(getSatelliteTileUrl()).toBe(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
    );
  });

  it("usa VITE_SATELLITE_TILE_URL quando definida", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_SATELLITE_TILE_URL", "https://tiles.local/{z}/{x}/{y}");
    const { getSatelliteTileUrl } = await import("./mapConfig");

    expect(getSatelliteTileUrl()).toBe("https://tiles.local/{z}/{x}/{y}");
  });
});
