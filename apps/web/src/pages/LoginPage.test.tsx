import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearToken } from "@/lib/auth";
import LoginPage from "./LoginPage";

function renderLoginPage(initialEntry = "/login") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <QueryClientProvider client={client}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<div>Home</div>} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText("E-mail"), {
    target: { value: "ana@exemplo.local" }
  });
  fireEvent.change(screen.getByLabelText("Senha"), {
    target: { value: "segredo" }
  });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
}

afterEach(() => {
  clearToken();
  vi.clearAllMocks();
});

describe("LoginPage", () => {
  it("apresenta o acesso como levantamento da propriedade", () => {
    renderLoginPage();

    expect(
      screen.getByRole("heading", { name: "Acessar o levantamento" })
    ).toBeTruthy();
  });

  it("confirma a criação da conta ao chegar do cadastro", () => {
    renderLoginPage("/login?registered=1");

    expect(screen.getByRole("status").textContent).toBe(
      "Conta criada. Entre com seu e-mail e senha."
    );
  });

  it("entra com usuário e senha e abre a home", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ access_token: "abc" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    renderLoginPage();
    fillAndSubmit();

    expect(await screen.findByText("Home")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/auth/token",
      expect.objectContaining({
        method: "POST",
        body: "username=ana%40exemplo.local&password=segredo"
      })
    );
  });

  it("mostra erro de credenciais inválidas", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Unauthorized" }), {
          status: 401
        })
      )
    );

    renderLoginPage();
    fillAndSubmit();

    expect((await screen.findByRole("alert")).textContent).toContain(
      "E-mail ou senha incorretos"
    );
  });

  it("mostra erro de conexão com a API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    renderLoginPage();
    fillAndSubmit();

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Não foi possível conectar ao servidor"
    );
  });
});
