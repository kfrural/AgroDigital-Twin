import type { TerritoryElement } from "@/types/api";

const validationLabels: Record<string, string> = {
  validated: "Validado",
  pending: "Pendente",
  corrected: "Corrigido",
  rejected: "Rejeitado"
};

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value);
}

function displayValue(value: string | null): string {
  return value ?? "Não informada";
}

function kindLabel(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const labels: Record<string, string> = { mina: "Mina/nascente", acude: "Açude", lago: "Lago", rio: "Rio/córrego", poco: "Poço", bebedouro: "Bebedouro", outro: "Outro" };
  return labels[value] ?? value;
}

function geometryLabel(element: TerritoryElement): string {
  const kind = kindLabel((element.attributes as Record<string, unknown> | undefined)?.kind);
  const prefix = kind ? `${kind} · ` : "";
  if (element.geometry.type === "Point") {
    return `${prefix}Ponto ${element.geometry.coordinates.join(", ")}`;
  }
  if (element.geometry.type === "LineString") {
    return `${prefix}Linha (${element.geometry.coordinates.length} pontos)`;
  }
  return `${prefix}${element.geometry.type} registrado`;
}

type ElementListProps = {
  elements: TerritoryElement[];
  emptyMessage: string;
  confirmingDeleteId: string | null;
  onEdit: (element: TerritoryElement) => void;
  onDelete: (element: TerritoryElement) => void;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
};

export default function ElementList({
  elements,
  emptyMessage,
  confirmingDeleteId,
  onEdit,
  onDelete,
  onConfirmDelete,
  onCancelDelete
}: ElementListProps) {
  if (elements.length === 0) {
    return <p className="status empty-state">{emptyMessage}</p>;
  }

  return (
    <ul className="element-list">
      {elements.map((element) => {
        const title = element.name ?? element.category;
        return (
          <li className="card element-card stack" key={element.id}>
            <div>
              <h3>{title}</h3>
              <p className="mono muted">{geometryLabel(element)}</p>
            </div>
            <dl className="element-meta">
              <div>
                <dt>Origem</dt>
                <dd className="mono">{displayValue(element.source_id)}</dd>
              </div>
              <div>
                <dt>Data da observação</dt>
                <dd className="mono">{displayValue(element.observed_at)}</dd>
              </div>
              <div>
                <dt>Método</dt>
                <dd>{element.detection_method ?? "Não informado"}</dd>
              </div>
              <div>
                <dt>Confiança</dt>
                <dd className="mono">
                  {element.confidence === null
                    ? "Não informada"
                    : `${formatNumber(element.confidence * 100)}%`}
                </dd>
              </div>
              <div>
                <dt>Validação</dt>
                <dd>{validationLabels[element.validation_status] ?? element.validation_status}</dd>
              </div>
              <div>
                <dt>Registrado em</dt>
                <dd className="mono">{element.created_at}</dd>
              </div>
              {element.created_by ? (
                <div>
                  <dt>Registrado por</dt>
                  <dd className="mono">{element.created_by}</dd>
                </div>
              ) : null}
            </dl>
            <div className="element-actions">
              <button
                className="button"
                type="button"
                onClick={() => onEdit(element)}
                aria-label={`Editar ${title}`}
              >
                Editar
              </button>
              <button
                className="button danger"
                type="button"
                onClick={() => onDelete(element)}
                aria-label={`Excluir ${title}`}
              >
                Excluir
              </button>
            </div>
            {confirmingDeleteId === element.id ? (
              <div className="stack" role="alertdialog" aria-label="Confirmação de exclusão">
                <p>Excluir este elemento permanentemente?</p>
                <div className="element-actions">
                  <button className="button" type="button" onClick={onCancelDelete}>
                    Cancelar
                  </button>
                  <button className="button danger" type="button" onClick={onConfirmDelete}>
                    Confirmar exclusão
                  </button>
                </div>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
