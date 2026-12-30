import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AccountPage from "./AccountPage";

function jsonResponse(payload: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => payload
  };
}

describe("AccountPage", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.includes("/auth/me")) {
          return jsonResponse({
            id: "u1",
            name: "Ana Produtora",
            email: "ana@exemplo.local",
            is_active: true,
            created_at: "2026-11-28T00:00:00Z"
          });
        }
        return jsonResponse([]);
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("mostra dados da conta vindos da API e atalhos", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });

    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <AccountPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText("Ana Produtora")).toBeTruthy();
    expect(screen.getByText("ana@exemplo.local")).toBeTruthy();
    expect(screen.getByText("Ativa")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Minhas propriedades/ }).getAttribute("href")).toBe("/propriedades");
    expect(screen.getByRole("link", { name: /Ajuda/ }).getAttribute("href")).toBe("/ajuda");
    expect(screen.getByRole("button", { name: "Sair da conta" })).toBeTruthy();
  });
});
