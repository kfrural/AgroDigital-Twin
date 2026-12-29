import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GeoImportDialog from "@/components/GeoImportDialog";

const originalFetch = globalThis.fetch;

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const validFeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [[[-44, -20], [-43.9, -20], [-43.9, -19.9], [-44, -19.9], [-44, -20]]],
      },
      properties: { name: "Fazenda Teste" },
    },
  ],
};

const validKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><name>Sítio KML</name>
<Polygon><outerBoundaryIs><LinearRing><coordinates>
-44,-20 -43.9,-20 -43.9,-19.9 -44,-19.9 -44,-20
</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></kml>`;

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
});

function upload(content: string, filename: string) {
  const file = new File([content], filename, { type: "application/octet-stream" });
  fireEvent.change(screen.getByLabelText("Arquivo"), { target: { files: [file] } });
}

describe("GeoImportDialog", () => {
  it("não renderiza quando fechado", () => {
    render(<GeoImportDialog isOpen={false} onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("abre dialog e mostra título e descrição", () => {
    render(<GeoImportDialog isOpen={true} onClose={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: /Importar GeoJSON/i })).not.toBeNull();
    expect(screen.getByText("Importar GeoJSON/KML")).not.toBeNull();
    expect(screen.getByLabelText("Arquivo")).not.toBeNull();
  });

  it("mantém botão Importar desabilitado sem arquivo", () => {
    render(<GeoImportDialog isOpen={true} onClose={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Importar" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it("carrega GeoJSON válido, sugere nome e exibe pré-visualização", async () => {
    render(<GeoImportDialog isOpen={true} onClose={vi.fn()} />);
    upload(JSON.stringify(validFeatureCollection), "fazenda.geojson");

    await waitFor(() => expect(screen.getByText("Visualizar GeoJSON")).not.toBeNull());
    expect((screen.getByLabelText("Nome da propriedade") as HTMLInputElement).value).toBe("Fazenda Teste");
    expect((screen.getByRole("button", { name: "Importar" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("mostra erro para GeoJSON com tipo não suportado", async () => {
    render(<GeoImportDialog isOpen={true} onClose={vi.fn()} />);
    upload('{"type": "Point", "coordinates": [-44, -20]}', "ponto.geojson");

    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/não suportada/i));
    expect((screen.getByRole("button", { name: "Importar" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("mostra erro para arquivo JSON malformado", async () => {
    render(<GeoImportDialog isOpen={true} onClose={vi.fn()} />);
    upload("{invalido", "quebrado.json");

    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/GeoJSON inválido/i));
  });

  it("aceita arquivo KML e envia conteúdo ao endpoint", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ id: "prop-1", name: "Sítio KML" }));
    vi.stubGlobal("fetch", fetchMock);
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(<GeoImportDialog isOpen={true} onClose={onClose} onSuccess={onSuccess} />);
    upload(validKml, "sitio.kml");

    await waitFor(() =>
      expect((screen.getByLabelText("Nome da propriedade") as HTMLInputElement).value).toBe("sitio")
    );
    fireEvent.click(screen.getByRole("button", { name: "Importar" }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(onClose).toHaveBeenCalled();
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.kml).toContain("<kml");
    expect(body.geometry_source).toBe("kml_import");
    expect(body.name).toBe("sitio");
  });

  it("importa GeoJSON válido via API e fecha dialog", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ id: "prop-123", name: "Fazenda Teste" }));
    vi.stubGlobal("fetch", fetchMock);
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(<GeoImportDialog isOpen={true} onClose={onClose} onSuccess={onSuccess} />);
    upload(JSON.stringify(validFeatureCollection), "fazenda.geojson");

    await waitFor(() => expect(screen.getByText("Visualizar GeoJSON")).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Importar" }));

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(onClose).toHaveBeenCalled();
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.geojson).toEqual(validFeatureCollection);
    expect(body.name).toBe("Fazenda Teste");
  });

  it("exibe mensagem de erro retornada pela API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ detail: "Geometria fora dos limites aproximados do Brasil" }, 422))
    );

    render(<GeoImportDialog isOpen={true} onClose={vi.fn()} />);
    upload(JSON.stringify(validFeatureCollection), "fazenda.geojson");
    await waitFor(() => expect(screen.getByText("Visualizar GeoJSON")).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Importar" }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toMatch(/fora dos limites aproximados do Brasil/i)
    );
  });

  it("fecha ao clicar em Cancelar, no botão X, no overlay ou pressionar Escape", () => {
    const onClose = vi.fn();
    render(<GeoImportDialog isOpen={true} onClose={onClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    fireEvent.click(document.querySelector(".dialog-overlay") as HTMLElement);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(4);
  });
});
