import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import DemoDataLoader from "@/components/DemoDataLoader";

const originalFetch = globalThis.fetch;

function renderLoader(onSuccess?: () => void) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  return render(
    <QueryClientProvider client={client}>
      <DemoDataLoader onSuccess={onSuccess} />
    </QueryClientProvider>
  );
}

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
});

describe("DemoDataLoader", () => {
  it("cria propriedade demo pela API e avisa o chamador", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ id: "demo-1", name: "Propriedade demo (simulada)" }), {
        status: 201,
        headers: { "content-type": "application/json" }
      })
    );
    vi.stubGlobal("fetch", fetchMock);
    const onSuccess = vi.fn();
    renderLoader(onSuccess);

    fireEvent.click(screen.getByRole("button", { name: /Carregar propriedade demo/ }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/properties/demo"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("exibe mensagem da API quando a criação falha", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ detail: "Falha ao criar demo" }), {
          status: 400,
          headers: { "content-type": "application/json" }
        })
      )
    );
    renderLoader();

    fireEvent.click(screen.getByRole("button", { name: /Carregar propriedade demo/ }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("Falha ao criar demo")).toBeTruthy();
  });
});
