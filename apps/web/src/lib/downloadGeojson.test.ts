import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BASE_URL, clearToken, setToken } from "./auth";
import { downloadPropertyGeojson } from "./downloadGeojson";

describe("downloadPropertyGeojson", () => {
  const fetchMock = vi.fn();
  const clickSpy = vi.fn();
  const createObjectURL = vi.fn(() => "blob:mock");
  const revokeObjectURL = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    clickSpy.mockReset();
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(URL, "createObjectURL").mockImplementation(createObjectURL);
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: revokeObjectURL
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      clickSpy(this);
    });
    setToken("token-teste");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(URL, "revokeObjectURL");
    clearToken();
  });

  it("baixa o arquivo quando a API responde ok", async () => {
    const blob = new Blob(['{"type":"FeatureCollection"}'], {
      type: "application/geo+json"
    });
    fetchMock.mockResolvedValue({ ok: true, blob: async () => blob });

    await downloadPropertyGeojson("p1", "propriedade-p1.geojson");

    expect(fetchMock).toHaveBeenCalledWith(`${BASE_URL}/properties/p1/geojson`, {
      headers: { Authorization: "Bearer token-teste" }
    });
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock");
  });

  it("usa o nome do arquivo informado no header Content-Disposition", async () => {
    const blob = new Blob(['{"type":"FeatureCollection"}'], {
      type: "application/geo+json"
    });
    let downloadedName = "";
    clickSpy.mockImplementation((anchor: HTMLAnchorElement) => {
      downloadedName = anchor.download;
    });
    fetchMock.mockResolvedValue({
      ok: true,
      headers: new Headers({
        "Content-Disposition": 'attachment; filename="propriedade-fazenda-serra-2026-12-03.geojson"'
      }),
      blob: async () => blob
    });

    await downloadPropertyGeojson("p1", "fallback.geojson");

    expect(downloadedName).toBe("propriedade-fazenda-serra-2026-12-03.geojson");
  });

  it("lança erro quando a API responde 401", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401 });

    await expect(downloadPropertyGeojson("p1", "x.geojson")).rejects.toThrow(
      "Não foi possível baixar o GeoJSON."
    );
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it("lança erro quando o fetch falha", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));

    await expect(downloadPropertyGeojson("p1", "x.geojson")).rejects.toThrow(
      "Não foi possível baixar o GeoJSON."
    );
  });
});
