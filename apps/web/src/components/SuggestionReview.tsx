import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { elementCategoryColors } from "@/lib/elementCategories";
import { validationLabel, formatConfidence } from "@/lib/formatters";
import { apiPatch } from "@/lib/api";
import type { TerritoryElement } from "@/types/api";

type Props = {
  propertyId: string;
  inferences: TerritoryElement[];
  onChange?: () => void;
};

const INFERENCE_LABELS: Record<string, string> = {
  municipality_inference: "Município",
  state_inference: "Estado/UF",
  fiscal_module_inference: "Módulo fiscal",
};

const INFERENCE_DESCRIPTIONS: Record<string, string> = {
  municipality_inference: "Município identificado por cruzamento espacial com a malha municipal.",
  state_inference: "Estado identificado por cruzamento espacial com a malha municipal.",
  fiscal_module_inference: "Módulo fiscal consultado na tabela oficial do INCRA para o município.",
};

function getInferenceLabel(category: string): string {
  return INFERENCE_LABELS[category] ?? category;
}

function getInferenceDescription(category: string): string {
  return INFERENCE_DESCRIPTIONS[category] ?? "Informação inferida automaticamente a partir de dados públicos ou processamento de imagens.";
}

export default function SuggestionReview({ propertyId, inferences, onChange }: Props) {
  const queryClient = useQueryClient();
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const updateValidation = useMutation({
    mutationFn: async ({ elementId, validationStatus }: { elementId: string; validationStatus: string }) => {
      await apiPatch<unknown>(`/properties/${propertyId}/elements/${elementId}`, {
        validation_status: validationStatus,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["property", propertyId] });
      queryClient.invalidateQueries({ queryKey: ["elements", propertyId] });
      onChange?.();
    },
    onError: (error: Error) => {
      console.error("Erro ao atualizar validação:", error);
      alert("Erro ao atualizar validação. Tente novamente.");
    },
    onSettled: () => setUpdatingId(null),
  });

  const handleUpdate = (elementId: string, status: "validated" | "rejected" | "corrected") => {
    setUpdatingId(elementId);
    updateValidation.mutate({ elementId, validationStatus: status });
  };

  if (inferences.length === 0) {
    return null;
  }

  return (
    <section className="card stack" aria-labelledby="suggestions-title">
      <h3 id="suggestions-title">Sugestões do sistema para revisão</h3>
      <p className="muted">
        O sistema identificou informações automaticamente. Revise cada sugestão e confirme, corrija ou descarte.
      </p>
      <ul className="stack">
        {inferences.map((inference) => (
          <li key={inference.id} className="card stack">
            <div className="inference-header">
              <div>
                <span
                  className="inference-badge"
                  style={{ backgroundColor: elementCategoryColors[inference.category] ?? "#6b7c6f" }}
                >
                  {getInferenceLabel(inference.category)}
                </span>
                <strong>{inference.name ?? "Sem nome"}</strong>
              </div>
              <span className={`validation-badge validation-badge--${inference.validation_status}`}>
                {validationLabel(inference.validation_status)}
              </span>
            </div>

            <dl className="inference-details stack">
              <div><dt>Origem</dt><dd className="mono">{inference.source_id ?? "Não informada"}</dd></div>
              <div><dt>Data da observação</dt><dd className="mono">{inference.observed_at ?? "Não informada"}</dd></div>
              <div><dt>Método</dt><dd>{inference.detection_method ?? "Não informado"}</dd></div>
              <div><dt>Confiança</dt><dd className="mono">{inference.confidence === null ? "Não informada" : formatConfidence(inference.confidence)}</dd></div>
              <div><dt>Descrição</dt><dd className="muted">{getInferenceDescription(inference.category)}</dd></div>
            </dl>

            <div className="inference-actions">
              {inference.validation_status === "pending" ? (
                <>
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => handleUpdate(inference.id, "validated")}
                    disabled={updatingId === inference.id}
                  >
                    {updatingId === inference.id ? "Confirmando..." : "Confirmar"}
                  </button>
                  <button
                    type="button"
                    className="button"
                    onClick={() => handleUpdate(inference.id, "corrected")}
                    disabled={updatingId === inference.id}
                  >
                    Corrigir
                  </button>
                  <button
                    type="button"
                    className="button danger"
                    onClick={() => handleUpdate(inference.id, "rejected")}
                    disabled={updatingId === inference.id}
                  >
                    Descartar
                  </button>
                </>
              ) : (
                <span className="muted">
                  Status: {validationLabel(inference.validation_status)}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}