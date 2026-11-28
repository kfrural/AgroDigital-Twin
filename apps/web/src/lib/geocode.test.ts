import { afterEach, describe, expect, it, vi } from "vitest";
import { searchLocations } from "./geocode";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("searchLocations", () => {
  it("normaliza resultados do Nominatim e limita a busca ao Brasil", async () => {
    const fetchMock = vi.fn(async (input: URL | string) => {
      expect(String(input)).toContain("nominatim.openstreetmap.org");
      return {
        ok: true,
        json: async () => [
          { place_id: 42, display_name: "Belo Horizonte, MG", lat: "-19.9", lon: "-43.9" }
        ]
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const results = await searchLocations("Belo Horizonte");

    expect(results).toEqual([
      {
        id: "42",
        label: "Belo Horizonte, MG",
        latitude: -19.9,
        longitude: -43.9,
        source: "OpenStreetMap Nominatim"
      }
    ]);
    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.searchParams.get("q")).toBe("Belo Horizonte");
    expect(url.searchParams.get("format")).toBe("jsonv2");
    expect(url.searchParams.get("addressdetails")).toBe("1");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("countrycodes")).toBe("br");
    expect(url.searchParams.get("accept-language")).toBe("pt-BR");
  });

  it("usa o endpoint padrão quando VITE_GEOCODER_URL está vazia", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_GEOCODER_URL", "");
    const fetchMock = vi.fn(async (input: URL | string) => {
      expect(String(input)).toContain("nominatim.openstreetmap.org");
      return { ok: true, json: async () => [] };
    });
    vi.stubGlobal("fetch", fetchMock);
    const { searchLocations: searchWithEmptyEndpoint } = await import("./geocode");

    await searchWithEmptyEndpoint("Belo Horizonte");

    expect(String(fetchMock.mock.calls[0][0])).toContain("nominatim.openstreetmap.org");
  });

  it("descarta resultados sem coordenadas válidas", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => [
          { place_id: 1, display_name: "Sem latitude", lat: null, lon: "-43.9" },
          { place_id: 2, display_name: "Válido", lat: "-19.1", lon: "-42.2" }
        ]
      }))
    );

    const results = await searchLocations("Minas Gerais");

    expect(results).toHaveLength(1);
    expect(results[0].label).toBe("Válido");
  });

  it("descarta itens malformados sem quebrar a busca", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => [
          null,
          { place_id: 2, display_name: 123, lat: "-19.1", lon: "-42.2" }
        ]
      }))
    );

    const results = await searchLocations("Minas Gerais");

    expect(results).toEqual([]);
  });

  it("descarta coordenadas fora do intervalo válido", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => [
          { place_id: 1, display_name: "Inválido", lat: "91", lon: "-43.9" },
          { place_id: 2, display_name: "Válido", lat: "-19.1", lon: "-42.2" }
        ]
      }))
    );

    const results = await searchLocations("Minas Gerais");

    expect(results).toHaveLength(1);
    expect(results[0].label).toBe("Válido");
  });

  it("rejeita resposta que não é uma lista", async () => {
    vi.stubGlobal(
      "fetch",
        vi.fn(async () => ({ ok: true, json: async () => ({ error: "invalid" }) }))
    );

    await expect(searchLocations("Uberlândia")).rejects.toThrow("Resposta de localização inválida");
  });

  it("não consulta a rede para textos curtos", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const results = await searchLocations("BH");

    expect(results).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lança erro quando a resposta não é bem-sucedida", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 503 })));

    await expect(searchLocations("Uberlândia")).rejects.toThrow("Falha ao buscar localização");
  });
});
