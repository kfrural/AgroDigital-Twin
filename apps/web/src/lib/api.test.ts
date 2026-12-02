import { afterEach, describe, expect, it, vi } from "vitest";
import { clearToken, getToken, setToken } from "./auth";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut, ApiError } from "./api";
import { propertyListSchema, propertySchema } from "./schemas";
import type { Property } from "@/types/api";

const propertyFixture = {
  id: "4f0f1c3d-2f0a-4d0f-9c2c-1f5b7a6d3e11",
  owner_id: "9c5f1f5a-8b2e-4d1c-9a0f-2d3e4f5a6b7c",
  name: "Sítio Boa Água",
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [-44.1, -19.9],
        [-44.0, -19.9],
        [-44.0, -19.8],
        [-44.1, -19.9]
      ]
    ]
  },
  area_ha: 42.31,
  perimeter_m: 2810.4,
  municipality: "Santa Bárbara",
  state: "MG",
  fiscal_module_ha: 20,
  size_class: "pequena",
  activities: ["agricultura", "pecuaria"],
  geometry_source: "user_drawing",
  validation_status: "validated",
  created_at: "2026-11-27T12:00:00Z",
  inferences: [
    {
      id: "7c1e9a3b-4d2f-4a6c-8e5b-0f1a2b3c4d5e",
      property_id: "4f0f1c3d-2f0a-4d0f-9c2c-1f5b7a6d3e11",
      source_id: null,
      category: "municipality_inference",
      name: "Santa Bárbara",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-44.1, -19.9],
            [-44.0, -19.9],
            [-44.0, -19.8],
            [-44.1, -19.9]
          ]
        ]
      },
      attributes: { ibge_code: "3161305" },
      confidence: 0.92,
      detection_method: "spatial_intersection",
      observed_at: "2026-11-27T12:00:00Z",
      validation_status: "pending",
      created_at: "2026-11-27T12:00:00Z"
    }
  ]
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" }
  });
}

afterEach(() => {
  clearToken();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("cliente HTTP", () => {
  it("envia Authorization e retorna dados validados", async () => {
    setToken("token-de-teste");
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiGet<unknown[]>("/properties")).resolves.toEqual([]);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer token-de-teste" })
      })
    );
  });

  it("usa VITE_API_BASE_URL quando configurada", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_API_BASE_URL", "https://api.exemplo.test/v1");
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse([]));
    vi.stubGlobal("fetch", fetchMock);
    const { apiGet: apiGetWithEnv } = await import("./api");

    await apiGetWithEnv("/properties");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.exemplo.test/v1/properties",
      expect.anything()
    );
  });

  it("lança ApiError com status e mensagem do detail", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ detail: "Geometria inválida." }, 422))
    );

    const error = await apiPost("/properties", {}).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      message: "Geometria inválida."
    });
  });

  it("traduz rejeição de fetch em ApiError com mensagem em português", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Failed to fetch"))
    );

    const error = await apiPost("/properties", {}).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 0,
      message: "Não foi possível conectar à API."
    });
  });

  it("limpa o token quando a API responde 401", async () => {
    setToken("token-expirado");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ detail: "Não autorizado" }, 401))
    );

    const error = await apiGet("/properties").catch((reason: unknown) => reason);

    expect(error).toMatchObject({ status: 401 });
    expect(getToken()).toBeNull();
  });

  it("limpa o token em 401 com corpo JSON malformado", async () => {
    setToken("token-expirado");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("{", {
          status: 401,
          headers: { "content-type": "application/json" }
        })
      )
    );

    const error = await apiGet("/properties").catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 401,
      message: "Falha na requisição com status 401"
    });
    expect(getToken()).toBeNull();
  });

  it("trata resposta 204 como undefined em DELETE", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiDelete("/properties/p1")).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("envia corpo JSON em POST", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: "p1" }, 201));
    vi.stubGlobal("fetch", fetchMock);

    await apiPost("/properties", { name: "Sítio" });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties",
      expect.objectContaining({
        method: "POST",
        body: '{"name":"Sítio"}',
        headers: expect.objectContaining({ "Content-Type": "application/json" })
      })
    );
  });

  it("envia corpo JSON em PATCH", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: "p1" }));
    vi.stubGlobal("fetch", fetchMock);

    await apiPatch("/properties/p1", { name: "Sítio Novo" });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1",
      expect.objectContaining({
        method: "PATCH",
        body: '{"name":"Sítio Novo"}'
      })
    );
  });

  it("envia corpo JSON em PUT", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: "p1" }));
    vi.stubGlobal("fetch", fetchMock);

    await apiPut("/properties/p1/geometry", { geometry: propertyFixture.geometry });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1/geometry",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ geometry: propertyFixture.geometry })
      })
    );
  });
});

describe("schemas da API", () => {
  it("valida uma propriedade com inferência real da API", () => {
    const parsed: Property = propertySchema.parse(propertyFixture);

    expect(parsed.inferences[0]).toMatchObject({
      detection_method: "spatial_intersection",
      validation_status: "pending"
    });
  });

  it("valida a lista simples devolvida por GET /properties", () => {
    expect(propertyListSchema.parse([propertyFixture])).toHaveLength(1);
  });

  it("rejeita propriedade sem medidas calculadas pela API", () => {
    const withoutArea: Record<string, unknown> = { ...propertyFixture };
    delete withoutArea.area_ha;

    expect(() => propertySchema.parse(withoutArea)).toThrow();
  });
});
