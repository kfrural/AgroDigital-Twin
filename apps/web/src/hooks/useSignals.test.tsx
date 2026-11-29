import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Alert, Indicator } from "@/types/api";
import { useAlerts, useIndicators } from "./useSignals";

const originalFetch = globalThis.fetch;

const indicatorFixture: Indicator = {
  id: "i1",
  property_id: "p1",
  element_id: null,
  source_id: null,
  code: "ndvi",
  value: 0.42,
  unit: "ratio",
  period_start: "2026-11-01T00:00:00Z",
  period_end: "2026-11-10T00:00:00Z",
  method: "observacao",
  computed_at: "2026-11-11T00:00:00Z",
  validation_status: "validated",
  created_at: "2026-11-11T00:00:00Z"
};

const alertFixture: Alert = {
  id: "a1",
  property_id: "p1",
  element_id: null,
  kind: "monitoramento",
  severity: "warning",
  title: "Verificar área",
  description: "Observação pendente de validação.",
  evidence: {},
  confidence: 0.6,
  observed_at: "2026-11-12T00:00:00Z",
  status: "open",
  recommended_action: "Conferir na próxima visita.",
  validation_status: "pending",
  created_at: "2026-11-12T00:00:00Z"
};

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

function jsonResponse(payload: unknown) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
  vi.clearAllMocks();
});

describe("useSignals", () => {
  it("carrega indicadores da propriedade", async () => {
    const fetchMock = vi.fn(async () => jsonResponse([indicatorFixture]));
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useIndicators("p1"), {
      wrapper: createWrapper()
    });

    await waitFor(() => expect(result.current.indicators).toHaveLength(1));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1/indicators",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("carrega alertas da propriedade", async () => {
    const fetchMock = vi.fn(async () => jsonResponse([alertFixture]));
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useAlerts("p1"), {
      wrapper: createWrapper()
    });

    await waitFor(() => expect(result.current.alerts).toHaveLength(1));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/properties/p1/alerts",
      expect.objectContaining({ method: "GET" })
    );
  });
});
