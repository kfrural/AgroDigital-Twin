import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import RegisterPage from "./RegisterPage";

function renderRegisterPage() {
  render(
    <MemoryRouter initialEntries={["/cadastro"]}>
      <Routes>
        <Route path="/cadastro" element={<RegisterPage />} />
        <Route path="/login" element={<div>Login</div>} />
        <Route path="/" element={<div>Home</div>} />
      </Routes>
    </MemoryRouter>
  );
}

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana" } });
  fireEvent.change(screen.getByLabelText("E-mail"), {
    target: { value: "ana@exemplo.local" }
  });
  fireEvent.change(screen.getByLabelText("Senha"), {
    target: { value: "senha-teste" }
  });
  fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("RegisterPage", () => {
  it("não chama a API com senha curta", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderRegisterPage();

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana" } });
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "ana@exemplo.local" }
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "curta" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe(
      "A senha precisa ter pelo menos 8 caracteres."
    );
  });

  it("mostra conflito sem sair da página", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Email already registered" }), {
          status: 409
        })
      )
    );
    renderRegisterPage();
    fillAndSubmit();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Este e-mail já está cadastrado."
    );
    expect(screen.queryByText("Login")).toBeNull();
  });

  it("cria conta e abre o login com confirmação", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            id: "uuid",
            name: "Ana",
            email: "ana@exemplo.local",
            is_active: true,
            created_at: "2026-11-30T00:00:00Z"
          }),
          { status: 201, headers: { "content-type": "application/json" } }
        )
      )
    );
    renderRegisterPage();
    fillAndSubmit();

    expect(await screen.findByText("Login")).toBeTruthy();
  });
});
