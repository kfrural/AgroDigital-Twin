import { afterEach, describe, expect, it, vi } from "vitest";
import { clearToken, getToken, login, register, setToken, TOKEN_KEY } from "./auth";

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" }
  });
}

afterEach(() => {
  clearToken();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("autenticação", () => {
  it("guarda o token sob agrodigital.token", () => {
    setToken("token-de-teste");

    expect(sessionStorage.getItem(TOKEN_KEY)).toBe("token-de-teste");
    expect(getToken()).toBe("token-de-teste");
  });

  it("envia login como formulário e guarda o access_token", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ access_token: "token-login", token_type: "bearer" })
      );
    vi.stubGlobal("fetch", fetchMock);

    const token = await login("produtor@exemplo.local", "senha-teste");

    expect(token).toBe("token-login");
    expect(getToken()).toBe("token-login");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/token",
      expect.objectContaining({
        method: "POST",
        body: "username=produtor%40exemplo.local&password=senha-teste",
        headers: expect.objectContaining({
          "Content-Type": "application/x-www-form-urlencoded"
        })
      })
    );
  });

  it("informa credenciais inválidas em 401", async () => {
    setToken("token-anterior");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ detail: "Unauthorized" }, 401)));

    await expect(login("ana", "errada")).rejects.toThrow("Credenciais inválidas.");
    expect(getToken()).toBeNull();
  });

  it("informa falha de conexão quando fetch rejeita", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(login("ana", "segredo")).rejects.toThrow(
      "Não foi possível conectar à API."
    );
  });

  it("envia cadastro como JSON para /auth/register", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ id: "uuid", name: "Ana", email: "ana@exemplo.local" }, 201)
    );
    vi.stubGlobal("fetch", fetchMock);

    await register({ name: "Ana", email: "ana@exemplo.local", password: "senha-teste" });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/auth/register");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      name: "Ana",
      email: "ana@exemplo.local",
      password: "senha-teste"
    });
    expect(getToken()).toBeNull();
  });

  it("informa e-mail já cadastrado em 409", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ detail: "Email already registered" }, 409))
    );

    await expect(
      register({ name: "Ana", email: "ana@exemplo.local", password: "senha-teste" })
    ).rejects.toThrow("Este e-mail já está cadastrado.");
  });

  it("recusa resposta de cadastro fora do contrato", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "unexpected" }), { status: 200 })
      )
    );

    await expect(
      register({ name: "Ana", email: "ana@exemplo.local", password: "senha-teste" })
    ).rejects.toThrow("Não foi possível criar a conta. Tente novamente.");
  });

  it("informa falha de conexão no cadastro", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(
      register({ name: "Ana", email: "ana@exemplo.local", password: "senha-teste" })
    ).rejects.toThrow("Não foi possível conectar à API.");
  });
});
