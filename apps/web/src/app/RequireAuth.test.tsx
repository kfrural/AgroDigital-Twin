import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { clearToken, setToken } from "@/lib/auth";
import RequireAuth from "./RequireAuth";

afterEach(() => {
  cleanup();
  clearToken();
});

describe("RequireAuth", () => {
  it("redireciona visitantes para login com o destino desejado", () => {
    render(
      <MemoryRouter initialEntries={["/propriedades?filtro=ativo"]}>
        <Routes>
          <Route path="/login" element={<p>Login</p>} />
          <Route path="/propriedades" element={<RequireAuth><p>Propriedades</p></RequireAuth>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Login")).toBeTruthy();
  });

  it("libera a rota para usuários autenticados", () => {
    setToken("abc");
    render(
      <MemoryRouter initialEntries={["/propriedades"]}>
        <Routes>
          <Route path="/propriedades" element={<RequireAuth><p>Propriedades</p></RequireAuth>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Propriedades")).toBeTruthy();
  });
});
