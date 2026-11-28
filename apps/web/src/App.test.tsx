import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import App from "./App";

vi.mock("maplibre-gl", () => {
  class MockMap {
    on(event: string, callback: () => void) {
      if (event === "load") {
        callback();
      }
    }
    addControl() {}
    addSource() {}
    addLayer() {}
    getLayer() {
      return true;
    }
    getSource() {
      return { setData: vi.fn() };
    }
    getStyle() {
      return { layers: [{ id: "osm" }] };
    }
    remove() {}
    off() {}
    flyTo() {}
    setLayoutProperty() {}
  }

  class MockNavigationControl {}

  class MockMarker {
    setLngLat() {
      return { addTo: () => this };
    }
    remove() {}
  }

  return {
    default: {
      Map: MockMap,
      NavigationControl: MockNavigationControl,
      Marker: MockMarker
    },
    Map: MockMap,
    NavigationControl: MockNavigationControl,
    Marker: MockMarker
  };
});

vi.stubGlobal(
  "fetch",
  vi.fn(async () => ({
    ok: true,
    headers: { get: () => "application/json" },
    json: async () => []
  })) as unknown as typeof fetch
);

describe("App", () => {
  it("renderiza a rota inicial sem quebrar", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/"]}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText("Painel")).toBeTruthy();
  });
});
