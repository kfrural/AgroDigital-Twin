import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useValidateElement } from "@/hooks/useElements";
import { elementCategoryColors } from "@/lib/elementCategories";
import { validationLabel, formatConfidence } from "@/lib/formatters";
import type { TerritoryElement, TerritoryElementValidationPayload } from "@/types/api";

type Props = {
  propertyId: string;
  inferences: TerritoryElement[];
  onChange?: () => void;
};

const INFERENCE_LABELS: Record<string, string> = {
  municipality_inference: "Município",
  state_inference: "Estado/UF",
  fiscal_module_inference: "Módulo fiscal",
  vegetation: "Vegetação",
  waterbody: "Corpo d'água",
  watercourse: "Curso d'água",
  building: "Construção"
};

const INFERENCE_DESCRIPTIONS: Record<string, string> = {
  municipality_inference: "Município identificado por cruzamento espacial com a malha municipal.",
  state_inference: "Estado identificado por cruzamento espacial com a malha municipal.",
  fiscal_module_inference: "Módulo fiscal consultado na tabela oficial do INCRA para o município.",
  vegetation: "Vegetação observada em dados de terreno; conferir em campo antes de qualquer decisão.",
  waterbody: "Corpo d'água observado em dados de terreno; conferir em campo antes de qualquer decisão.",
  watercourse: "Curso d'água observado em dados de terreno; conferir em campo antes de qualquer decisão.",
  building: "Construção observada em dados de terreno; conferir em campo antes de qualquer decisão."
};

function getInferenceLabel(category: string): string {
  return INFERENCE_LABELS[category] ?? category;
}

function getInferenceDescription(category: string): string {
  return INFERENCE_DESCRIPTIONS[category] ?? "Informação inferida automaticamente a partir de dados públicos ou processamento de imagens.";
}

function attributeText(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() !== "" ? value : fallback;
}

function sourceLabel(inference: TerritoryElement): string {
  return attributeText(
    inference.attributes.source_name ?? inference.attributes.source,
    inference.source_id ?? "Não informada"
  );
}

function qualityFlags(inference: TerritoryElement): string {
  const flags = inference.attributes.quality_flags;
  if (Array.isArray(flags)) {
    const values = flags.filter((flag): flag is string => typeof flag === "string");
    return values.length > 0 ? values.join(", ") : "Não informadas";
  }
  return "Não informadas";
}

function isPending(status: string): boolean {
  return status === "pending_confirmation" || status === "pending";
}

export default function SuggestionReview({ propertyId, inferences, onChange }: Props) {
  const navigate = useNavigate();
  const validateElement = useValidateElement();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleValidation = (
    inference: TerritoryElement,
    status: TerritoryElementValidationPayload["status"]
  ) => {
    setErrorMessage(null);
    setUpdatingId(inference.id);
    validateElement.mutate(
      { propertyId, elementId: inference.id, payload: { status } },
      {
        onSuccess: () => onChange?.(),
        onError: (error: Error) => setErrorMessage(error.message),
        onSettled: () => setUpdatingId(null)
      }
    );
  };

  if (inferences.length === 0) {
    return null;
  }

  return (
    <section className="card stack" aria-labelledby="suggestions-title">
      <h3 id="suggestions-title">Sugestões do sistema para revisão</h3>
      <p className="muted">
        Observações automáticas de apoio, sujeitas à conferência em campo. Reveja a origem antes de confirmar, corrigir ou descartar.
      </p>
      {errorMessage ? <div className="status error" role="alert">{errorMessage}</div> : null}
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
                {inference.attributes.simulated === true ? (
                  <span className="detail-badge detail-badge--simulated">Simulado</span>
                ) : null}
              </div>
              <span className={`validation-badge validation-badge--${inference.validation_status}`}>
                {validationLabel(inference.validation_status)}
              </span>
            </div>

            <dl className="inference-details stack">
              <div><dt>Origem</dt><dd className="mono">{sourceLabel(inference)}</dd></div>
              <div><dt>URL da origem</dt><dd className="mono">{attributeText(inference.attributes.source_url, "Não informada")}</dd></div>
              <div><dt>Licença</dt><dd>{attributeText(inference.attributes.license, "Não informada")}</dd></div>
              <div><dt>Data da observação</dt><dd className="mono">{inference.observed_at ?? "Não informada"}</dd></div>
              <div><dt>Método</dt><dd>{inference.detection_method ?? "Não informado"}</dd></div>
              <div><dt>Confiança</dt><dd className="mono">{inference.confidence === null ? "Não informada" : formatConfidence(inference.confidence)}</dd></div>
              <div><dt>Sinais de qualidade</dt><dd>{qualityFlags(inference)}</dd></div>
              <div><dt>Descrição</dt><dd className="muted">{getInferenceDescription(inference.category)}</dd></div>
            </dl>

            <div className="inference-actions">
              {isPending(inference.validation_status) ? (
                <>
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => handleValidation(inference, "confirmed")}
                    disabled={updatingId === inference.id}
                  >
                    {updatingId === inference.id ? "Confirmando..." : "Confirmar"}
                  </button>
                  <button
                    type="button"
                    className="button"
                    onClick={() => navigate(`/propriedades/${propertyId}/elementos/${inference.category}?edit=${inference.id}`)}
                    disabled={updatingId === inference.id}
                  >
                    Corrigir
                  </button>
                  <button
                    type="button"
                    className="button danger"
                    onClick={() => handleValidation(inference, "rejected")}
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
