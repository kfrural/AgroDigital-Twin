import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let LocationSearchComponent: typeof import("./LocationSearch").default;

beforeEach(async () => {
  vi.resetModules();
  LocationSearchComponent = (await import("./LocationSearch")).default;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function successFetch(placeId: number, label: string, lat: string, lon: string) {
  return vi.fn(async () => ({
    ok: true,
    json: async () => [{ place_id: placeId, display_name: label, lat, lon }]
  }));
}

describe("LocationSearch", () => {
  it("mostra resultados e permite selecionar um local", async () => {
    vi.stubGlobal("fetch", successFetch(7, "Poços de Caldas, MG", "-21.47", "-46.56"));
    const onSelect = vi.fn();

    render(<LocationSearchComponent onSelect={onSelect} />);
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

    render(<LocationSearchComponent onSelect={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Endereço ou município"), {
      target: { value: "Lugar que não existe" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));

    expect(
      await screen.findByText("Nenhuma localização encontrada. Tente outro termo.")
    ).toBeTruthy();
  });

  it("mostra erro quando a busca falha", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 500 })));

    render(<LocationSearchComponent onSelect={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Endereço ou município"), {
      target: { value: "Uberlândia" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));

    expect(
      await screen.findByText("Não foi possível buscar a localização. Tente novamente.")
    ).toBeTruthy();
  });

  it("não consulta automaticamente enquanto o usuário digita", () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<LocationSearchComponent onSelect={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Endereço ou município"), {
      target: { value: "Belo Horizonte" }
    });
    act(() => vi.advanceTimersByTime(1500));

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("desabilita a busca por um segundo após cada consulta", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", successFetch(1, "Belo Horizonte, MG", "-19.9", "-43.9"));

    render(<LocationSearchComponent onSelect={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Endereço ou município"), {
      target: { value: "Belo Horizonte" }
    });
    const button = screen.getByRole("button", { name: "Buscar" }) as HTMLButtonElement;
    fireEvent.click(button);

    expect(button.disabled).toBe(true);
    await act(async () => {
      await Promise.resolve();
    });
    act(() => vi.advanceTimersByTime(1000));
    expect(button.disabled).toBe(false);
  });

  it("não desabilita a busca para texto curto", () => {
    vi.stubGlobal("fetch", successFetch(1, "Belo Horizonte, MG", "-19.9", "-43.9"));

    render(<LocationSearchComponent onSelect={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Endereço ou município"), {
      target: { value: "BH" }
    });
    const button = screen.getByRole("button", { name: "Buscar" }) as HTMLButtonElement;
    fireEvent.click(button);

    expect(button.disabled).toBe(false);
  });

  it("respeita o intervalo mínimo entre instâncias diferentes", async () => {
    const fetchMock = successFetch(1, "Belo Horizonte, MG", "-19.9", "-43.9");
    vi.stubGlobal("fetch", fetchMock);

    render(
      <>
        <LocationSearchComponent onSelect={vi.fn()} />
        <LocationSearchComponent onSelect={vi.fn()} />
      </>
    );
    const inputs = screen.getAllByRole("textbox");
    const buttons = screen.getAllByRole("button", { name: "Buscar" });
    fireEvent.change(inputs[0], { target: { value: "Belo Horizonte" } });
    fireEvent.change(inputs[1], { target: { value: "Uberlândia" } });
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("não mostra resultado de uma busca cancelada ao limpar o campo", async () => {
    let resolveFetch: (value: unknown) => void = () => undefined;
    const fetchMock = vi.fn(
      () => new Promise((resolve) => {
        resolveFetch = resolve;
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<LocationSearchComponent onSelect={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Endereço ou município"), {
      target: { value: "Belo Horizonte" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    fireEvent.change(screen.getByLabelText("Endereço ou município"), { target: { value: "" } });

    await act(async () => {
      resolveFetch({
        ok: true,
        json: async () => [
          { place_id: 1, display_name: "Belo Horizonte, MG", lat: "-19.9", lon: "-43.9" }
        ]
      });
    });

    expect(screen.queryByRole("button", { name: /Belo Horizonte, MG/ })).toBeNull();
  });

  it("não consulta novamente depois de selecionar um resultado", async () => {
    const fetchMock = successFetch(1, "Belo Horizonte, MG", "-19.9", "-43.9");
    vi.stubGlobal("fetch", fetchMock);

    render(<LocationSearchComponent onSelect={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Endereço ou município"), {
      target: { value: "Belo Horizonte" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    const result = await screen.findByRole("button", { name: /Belo Horizonte, MG/ });

    fireEvent.click(result);
    fetchMock.mockClear();
    vi.useFakeTimers();
    act(() => vi.advanceTimersByTime(1500));

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
