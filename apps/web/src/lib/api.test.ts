import { afterEach, describe, expect, it, vi } from "vitest";
import { clearToken, setToken } from "./auth";
import { apiGet } from "./api";

afterEach(() => {
  clearToken();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("apiRequest", () => {
  it("envia token Bearer nas requisições autenticadas", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => []
    }));
    vi.stubGlobal("fetch", fetchMock);
    setToken("token-teste");

    await apiGet("/properties");

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/v1/properties",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer token-teste" })
      })
    );
  });

  it("usa o endpoint configurado por VITE_API_BASE_URL", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_API_BASE_URL", "http://api.local/api/v1");
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      expect(String(input)).toContain("http://api.local/api/v1/properties");
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => []
      };
    });
    vi.stubGlobal("fetch", fetchMock);
    const { apiGet: apiGetWithEnv } = await import("./api");

    await apiGetWithEnv("/properties");

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "http://api.local/api/v1/properties"
    );
  });
});
