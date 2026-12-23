import type { FormEvent } from "react";
import type { ElementSelectionMode } from "@/lib/elementCategories";
import type { GeoJsonGeometry } from "@/types/api";
import ElementAttributeFields from "./ElementAttributeFields";

export type ElementFormValues = {
  name: string;
  geometry: GeoJsonGeometry;
  attributes: Record<string, unknown>;
};

type ElementFormProps = {
  category: string;
  name: string;
  geometry: GeoJsonGeometry | null;
  selectionMode: ElementSelectionMode;
  submitLabel: string;
  busy: boolean;
  attributes: Record<string, unknown>;
  onNameChange: (value: string) => void;
  onAttributesChange: (attributes: Record<string, unknown>) => void;
  onSubmit: (values: ElementFormValues) => void;
  onCancel?: () => void;
};

function geometryLabel(geometry: GeoJsonGeometry | null): string {
  if (!geometry) {
    return "Nenhuma geometria selecionada.";
  }
  if (geometry.type === "Point") {
    return `Ponto selecionado: ${geometry.coordinates.join(", ")}`;
  }
  if (geometry.type === "LineString") {
    return `Linha selecionada (${geometry.coordinates.length} pontos).`;
  }
  return `${geometry.type} selecionado.`;
}

export default function ElementForm({
  category,
  name,
  geometry,
  selectionMode,
  submitLabel,
  busy,
  attributes,
  onNameChange,
  onAttributesChange,
  onSubmit,
  onCancel
}: ElementFormProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!geometry) {
      return;
    }
    onSubmit({ name, geometry, attributes });
  };

  return (
    <form className="card stack element-form" onSubmit={handleSubmit}>
      <h2>Registro do elemento</h2>
      <p className="muted">
        {selectionMode === "polygon"
          ? "Selecione a área do elemento no mapa."
          : selectionMode === "line"
            ? "Desenhe a linha no mapa."
            : "Selecione o ponto do elemento no mapa."}
      </p>
      <label htmlFor="element-name">Nome do elemento</label>
      <input
        id="element-name"
        type="text"
        value={name}
        onChange={(event) => onNameChange(event.target.value)}
        placeholder="Ex.: Casa principal"
      />
      <ElementAttributeFields
        category={category}
        attributes={attributes}
        onAttributesChange={onAttributesChange}
      />
      <p className="geometry-status mono" data-testid="element-geometry-status">
        {geometryLabel(geometry)}
      </p>
      <div className="element-form-actions">
        <button className="button primary" type="submit" disabled={busy || !geometry}>
          {submitLabel}
        </button>
        {onCancel ? (
          <button className="button" type="button" onClick={onCancel}>
            Cancelar edição
          </button>
        ) : null}
      </div>
    </form>
  );
}
