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

  it("usa mensagens do formulário em vez da validação nativa", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderRegisterPage();

    const form = screen.getByRole("button", { name: "Criar conta" }).closest("form");
    expect(form?.hasAttribute("novalidate")).toBe(true);

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "ana@exemplo.local" }
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "senha-teste" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Informe seu nome.");
  });

  it("mostra erro para e-mail inválido", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderRegisterPage();

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana" } });
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "sem-arroba" }
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "senha-teste" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Informe um e-mail válido.");
  });

  it("explica o limite máximo do nome", () => {
    vi.stubGlobal("fetch", vi.fn());
    renderRegisterPage();

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "A".repeat(121) }
    });
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "ana@exemplo.local" }
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "senha-teste" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(screen.getByRole("alert").textContent).toBe(
      "O nome não pode passar de 120 caracteres."
    );
  });

  it("explica o limite máximo da senha", () => {
    vi.stubGlobal("fetch", vi.fn());
    renderRegisterPage();

    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana" } });
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "ana@exemplo.local" }
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "s".repeat(129) }
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(screen.getByRole("alert").textContent).toBe(
      "A senha não pode passar de 128 caracteres."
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
