import { afterEach, describe, expect, it, vi } from "vitest";
import { clearToken, getToken, login, setToken } from "./auth";

afterEach(() => {
  clearToken();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("auth", () => {
  it("remove o token ao sair", () => {
    setToken("token-teste");
    clearToken();
    expect(getToken()).toBeNull();
  });

  it("envia login para /api/v1/auth/token e guarda o token", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ access_token: "token-login", token_type: "bearer" })
    }));
    vi.stubGlobal("fetch", fetchMock);

    const token = await login("produtor@simulado.local", "senha-teste");

    expect(token).toBe("token-login");
    expect(getToken()).toBe("token-login");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/v1/auth/token",
      expect.objectContaining({
        method: "POST",
        body: "username=produtor%40simulado.local&password=senha-teste"
      })
    );
  });
});
