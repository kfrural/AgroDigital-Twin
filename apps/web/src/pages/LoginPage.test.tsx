import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearToken, getToken } from "@/lib/auth";
import LoginPage from "./LoginPage";

afterEach(() => {
  clearToken();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("LoginPage", () => {
  it("faz login em /api/v1/auth/token e grava o token", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ access_token: "abc", token_type: "bearer" })
    }));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "produtor@simulado.local" }
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "senha123" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => expect(getToken()).toBe("abc"));
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/v1/auth/token",
      expect.objectContaining({ method: "POST" })
    );
  });
});
