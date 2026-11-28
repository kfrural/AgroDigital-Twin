import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import LocationSearch from "./LocationSearch";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("LocationSearch", () => {
  it("mostra resultados e permite selecionar um local", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => [
          { place_id: 7, display_name: "Poços de Caldas, MG", lat: "-21.47", lon: "-46.56" }
        ]
      }))
    );
    const onSelect = vi.fn();

    render(<LocationSearch onSelect={onSelect} />);
    fireEvent.change(screen.getByLabelText("Endereço ou município"), {
      target: { value: "Poços de Caldas" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));

    const result = await screen.findByRole("button", { name: /Poços de Caldas, MG/ });
    expect(screen.getByText(/OpenStreetMap Nominatim/)).toBeTruthy();
    fireEvent.click(result);

    expect(onSelect).toHaveBeenCalledWith({
      id: "7",
      label: "Poços de Caldas, MG",
      latitude: -21.47,
      longitude: -46.56,
      source: "OpenStreetMap Nominatim"
    });
  });

  it("mostra estado vazio quando não há resultados", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => [] })));

    render(<LocationSearch onSelect={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Endereço ou município"), {
      target: { value: "Lugar que não existe" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));

    expect(await screen.findByText("Nenhuma localização encontrada.")).toBeTruthy();
  });

  it("mostra erro quando a busca falha", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 500 })));

    render(<LocationSearch onSelect={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Endereço ou município"), {
      target: { value: "Uberlândia" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));

    expect(
      await screen.findByText("Não foi possível buscar a localização. Tente novamente.")
    ).toBeTruthy();
  });
});
