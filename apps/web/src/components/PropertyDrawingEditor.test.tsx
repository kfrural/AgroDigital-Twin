import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PropertyDrawingEditor from "@/components/PropertyDrawingEditor";
import type { GeoJsonGeometry } from "@/types/api";

const polygon: GeoJsonGeometry = {
  type: "Polygon",
  coordinates: [
    [
      [-44, -20],
      [-43, -20],
      [-43, -19],
      [-44, -19],
      [-44, -20]
    ]
  ]
};

describe("PropertyDrawingEditor", () => {
  it("permite ajustar coordenadas, adicionar vértice e salvar o polígono fechado", async () => {
    const onSave = vi.fn();
    render(
      <PropertyDrawingEditor
        geometry={polygon}
        onSave={onSave}
        onCancel={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText("Longitude do vértice 1"), {
      target: { value: "-44.5" }
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Adicionar depois" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const saved = onSave.mock.calls[0][0] as GeoJsonGeometry;
    expect(saved.type).toBe("Polygon");
    const ring = (saved.coordinates as number[][][])[0];
    expect(ring).toHaveLength(6);
    expect(ring[0]).toEqual([-44.5, -20]);
    expect(ring[ring.length - 1]).toEqual(ring[0]);
  });

  it("move vértice com teclado e bloqueia geometria auto-intersectada", async () => {
    const onSave = vi.fn();
    render(
      <PropertyDrawingEditor
        geometry={polygon}
        onSave={onSave}
        onCancel={vi.fn()}
      />
    );

    fireEvent.keyDown(screen.getByLabelText("Vértice 1"), { key: "ArrowRight" });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByLabelText("Longitude do vértice 2"), {
      target: { value: "-44.2" }
    });
    fireEvent.change(screen.getByLabelText("Latitude do vértice 2"), {
      target: { value: "-19" }
    });
    fireEvent.change(screen.getByLabelText("Longitude do vértice 3"), {
      target: { value: "-43" }
    });
    fireEvent.change(screen.getByLabelText("Latitude do vértice 3"), {
      target: { value: "-20" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(screen.getByRole("alert").textContent).toMatch(/auto-intersectar/);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("permite cancelar a edição", () => {
    const onCancel = vi.fn();
    render(
      <PropertyDrawingEditor
        geometry={polygon}
        onSave={vi.fn()}
        onCancel={onCancel}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
