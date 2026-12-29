import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ReportGenerator from "@/components/ReportGenerator";

const originalFetch = globalThis.fetch;

afterEach(() => {
  vi.stubGlobal("fetch", originalFetch);
});

describe("ReportGenerator", () => {
  it("baixa o relatório HTML por padrão", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
        new Response("<html>Relatório observacional</html>", {
          status: 200,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "content-disposition": 'attachment; filename="relatorio-fazenda.html"'
          }
        })
    );
    vi.stubGlobal("fetch", fetchMock);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<ReportGenerator propertyId="p1" propertyName="Fazenda Serra" />);
    fireEvent.click(screen.getByRole("button", { name: "Gerar relatório" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(String(fetchMock.mock.calls[0][0])).toContain("/properties/p1/report?format=html");
    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
  });

  it("permite escolher GeoJSON e exibe erro da API", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
        new Response(JSON.stringify({ detail: "Relatório indisponível" }), {
          status: 400,
          headers: { "content-type": "application/json" }
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<ReportGenerator propertyId="p1" propertyName="Fazenda Serra" />);
    fireEvent.change(screen.getByLabelText("Formato do relatório"), {
      target: { value: "geojson" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Gerar relatório" }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("Relatório indisponível")).toBeTruthy();
    expect(String(fetchMock.mock.calls[0][0])).toContain("format=geojson");
  });
});
