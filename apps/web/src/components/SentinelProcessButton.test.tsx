import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SentinelProcessButton } from "./SentinelProcessButton";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode } from "react";

// Mock do apiPost
vi.mock("@/lib/api", () => ({
  apiPost: vi.fn(),
}));

import { apiPost } from "@/lib/api";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
    mutations: { retry: false },
  },
});

function renderWithProviders(ui: ReactNode) {
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>
  );
}

describe("SentinelProcessButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();
  });

  it("renderiza botão com texto inicial", () => {
    renderWithProviders(<SentinelProcessButton propertyId="p1" />);
    const button = screen.getByRole("button", { name: /Processar Sentinel-2/i });
    expect(button).not.toBeNull();
    expect(button.textContent).toContain("Processar Sentinel-2");
  });

  it("mostra estado de loading ao clicar", async () => {
    // Mock resolve após um delay
    const mockApiPost = apiPost as vi.Mock;
    mockApiPost.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({
        scene_id: "S2A_TEST",
        datetime: "2026-11-15T13:27:21Z",
        cloud_cover: 5.0,
        elements_created: [
          { id: "1", category: "dense_vegetation", area_ha: 50 },
          { id: "2", category: "grassland", area_ha: 30 },
        ],
        indicators_created: [
          { code: "NDVI", value: 0.6 },
          { code: "NDWI", value: 0.1 },
        ],
        disclaimer: "Test disclaimer",
      }), 100))
    );

    renderWithProviders(<SentinelProcessButton propertyId="p1" />);
    const button = screen.getByRole("button", { name: /Processar Sentinel-2/i });
    
    fireEvent.click(button);
    
    await waitFor(() => {
      expect(button.textContent).toContain("Processando...");
    });
    
    // Espera a mutação completar
    await waitFor(() => {
      expect(button.textContent).toContain("Processar Sentinel-2");
    });
  });

  it("desabilita botão durante processamento", async () => {
    const mockApiPost = apiPost as vi.Mock;
    mockApiPost.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({
        scene_id: "S2A_TEST",
        datetime: "2026-11-15T13:27:21Z",
        cloud_cover: 5.0,
        elements_created: [],
        indicators_created: [],
        disclaimer: "Test",
      }), 200))
    );

    renderWithProviders(<SentinelProcessButton propertyId="p1" />);
    const button = screen.getByRole("button", { name: /Processar Sentinel-2/i });
    
    expect(button.disabled).toBe(false);
    
    fireEvent.click(button);
    
    await waitFor(() => {
      expect(button.disabled).toBe(true);
    });
  });
});