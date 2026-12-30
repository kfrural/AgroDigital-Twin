import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { clearToken, setToken } from "@/lib/auth";
import RequireGuest from "./RequireGuest";

afterEach(() => {
  cleanup();
  clearToken();
});

describe("RequireGuest", () => {
  it("libera a rota para visitantes", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<RequireGuest><p>Login</p></RequireGuest>} />
          <Route path="/propriedades" element={<p>Propriedades</p>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Login")).toBeTruthy();
  });

  it("redireciona usuários autenticados para as propriedades", () => {
    setToken("abc");

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<RequireGuest><p>Login</p></RequireGuest>} />
          <Route path="/propriedades" element={<p>Propriedades</p>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Propriedades")).toBeTruthy();
    expect(screen.queryByText("Login")).toBeNull();
  });
});
