import type { TerritoryElement } from "@/types/api";

type SuggestionReviewProps = {
  suggestions: TerritoryElement[];
  onConfirm: (id: string) => void;
  onCorrect: (id: string) => void;
  onReject: (id: string) => void;
};

const statusLabel: Record<TerritoryElement["status"], string> = {
  detected: "Pendente",
  confirmed: "Confirmado",
  corrected: "Corrigido",
  rejected: "Rejeitado"
};

export default function SuggestionReview({
  suggestions,
  onConfirm,
  onCorrect,
  onReject
}: SuggestionReviewProps) {
  return (
    <section className="card" aria-labelledby="suggestions-title">
      <h3 id="suggestions-title">Sugestões automáticas</h3>
      <ul className="list">
        {suggestions.map((item) => (
          <li key={item.id} className="list-item">
            <div>
              <strong>{item.name}</strong>
              <div className="muted">
                {item.type} · {statusLabel[item.status]}
                {typeof item.confidence === "number" ? ` · confiança ${Math.round(item.confidence * 100)}%` : ""}
              </div>
            </div>
            <div className="row">
              <button className="button primary" type="button" onClick={() => onConfirm(item.id)}>
                Confirmar
              </button>
              <button className="button" type="button" onClick={() => onCorrect(item.id)}>
                Corrigir
              </button>
              <button className="button danger" type="button" onClick={() => onReject(item.id)}>
                Rejeitar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
