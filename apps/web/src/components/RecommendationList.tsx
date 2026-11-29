import type { Alert, Indicator } from "@/types/api";

const validationLabels: Record<string, string> = {
  validated: "Validado",
  pending: "Pendente",
  corrected: "Corrigido",
  rejected: "Rejeitado"
};

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(value);
}

function formatConfidence(value: number | null): string {
  return value === null ? "Não informada" : `${formatNumber(value * 100)}%`;
}

function validationLabel(status: string): string {
  return validationLabels[status] ?? status;
}

function evidenceValue(value: unknown, fallback: string): string {
  if (typeof value === "string" && value.trim() !== "") {
    return value;
  }
  if (typeof value === "number") {
    return formatNumber(value);
  }
  return fallback;
}

type RecommendationListProps = {
  alerts: Alert[];
  indicators: Indicator[];
};

export default function RecommendationList({ alerts, indicators }: RecommendationListProps) {
  return (
    <div className="stack">
      {alerts.length > 0 ? (
        <section className="stack" aria-labelledby="signals-alerts-title">
          <h2 id="signals-alerts-title">Ações sugeridas</h2>
          <ul className="element-list">
            {alerts.map((alert) => (
              <li className="card stack element-card" key={alert.id}>
                <div>
                  <h3>{alert.title}</h3>
                  <p className="muted">{alert.description}</p>
                </div>
                <dl className="element-meta">
                  <div>
                    <dt>Origem</dt>
                    <dd className="mono">
                      {evidenceValue(alert.evidence.source_id, "Não informada")}
                    </dd>
                  </div>
                  <div>
                    <dt>Data da observação</dt>
                    <dd className="mono">{alert.observed_at ?? "Não informada"}</dd>
                  </div>
                  <div>
                    <dt>Método</dt>
                    <dd>{evidenceValue(alert.evidence.method, "Não informado")}</dd>
                  </div>
                  <div>
                    <dt>Confiança</dt>
                    <dd className="mono">{formatConfidence(alert.confidence)}</dd>
                  </div>
                  <div>
                    <dt>Validação</dt>
                    <dd>{validationLabel(alert.validation_status)}</dd>
                  </div>
                </dl>
                <p>
                  <strong>Ação sugerida:</strong>{" "}
                  {alert.recommended_action ?? "Não informada"}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {indicators.length > 0 ? (
        <section className="stack" aria-labelledby="signals-indicators-title">
          <h2 id="signals-indicators-title">Indicadores observados</h2>
          <ul className="element-list">
            {indicators.map((indicator) => (
              <li className="card stack element-card" key={indicator.id}>
                <div>
                  <h3>{indicator.code}</h3>
                  <p className="mono muted">
                    {formatNumber(indicator.value)} {indicator.unit}
                  </p>
                </div>
                <dl className="element-meta">
                  <div>
                    <dt>Origem</dt>
                    <dd className="mono">{indicator.source_id ?? "Não informada"}</dd>
                  </div>
                  <div>
                    <dt>Início do período</dt>
                    <dd className="mono">{indicator.period_start ?? "Não informada"}</dd>
                  </div>
                  <div>
                    <dt>Fim do período</dt>
                    <dd className="mono">{indicator.period_end ?? "Não informada"}</dd>
                  </div>
                  <div>
                    <dt>Método</dt>
                    <dd>{indicator.method ?? "Não informado"}</dd>
                  </div>
                  <div>
                    <dt>Calculado em</dt>
                    <dd className="mono">{indicator.computed_at}</dd>
                  </div>
                  <div>
                    <dt>Validação</dt>
                    <dd>{validationLabel(indicator.validation_status)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
