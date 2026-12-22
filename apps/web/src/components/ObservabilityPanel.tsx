import { useState } from "react";
import CropPredictionPanel from "@/components/CropPredictionPanel";
import {
  useCarAuditReport,
  useCreditRisk,
  useRagQuery
} from "@/hooks/useObservability";
import type { RagQueryResponse } from "@/types/api";

type PanelTab = "car" | "credito" | "safra" | "consulta";

const statusLabels: Record<string, string> = {
  compliant: "Sem divergência observada",
  minor_divergence: "Divergência menor",
  major_divergence: "Divergência relevante",
  critical_divergence: "Divergência crítica",
  no_data: "Sem dados suficientes",
  low: "Atenção baixa",
  moderate: "Atenção moderada",
  high: "Atenção alta",
  critical: "Atenção crítica"
};

export default function ObservabilityPanel({
  propertyId
}: {
  propertyId: string | undefined;
}) {
  const [tab, setTab] = useState<PanelTab>("car");
  const [question, setQuestion] = useState("");
  const car = useCarAuditReport(propertyId);
  const credit = useCreditRisk(propertyId);
  const rag = useRagQuery(propertyId);

  return (
    <section className="observability card" aria-label="Auditoria, risco e consulta técnica">
      <div className="observability__tabs" role="tablist" aria-label="Ferramentas de observação">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "car"}
          onClick={() => setTab("car")}
        >
          Auditoria CAR
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "credito"}
          onClick={() => setTab("credito")}
        >
          Risco climático e cadastral
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "safra"}
          onClick={() => setTab("safra")}
        >
          Estimativa de safra
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "consulta"}
          onClick={() => setTab("consulta")}
        >
          Consulta técnica
        </button>
      </div>

      {tab === "car" ? (
        <div role="tabpanel" className="observability__body">
          <p className="eyebrow">Conferência declarativa · observação por satélite e inventário</p>
          <h3>Auditoria do CAR</h3>
          {car.isLoading ? (
            <p className="muted">Calculando relatório observacional...</p>
          ) : car.error || !car.data ? (
            <p className="muted">Relatório indisponível para esta propriedade.</p>
          ) : (
            <>
              <div className="observability__headline">
                <span className="detail-badge">
                  {statusLabels[car.data.overall_status] ?? car.data.overall_status}
                </span>
                <span className="muted">{car.data.total_divergences} divergência(s)</span>
              </div>
              {(car.data.divergences ?? []).length > 0 ? (
                <ul className="observability__list">
                  {(car.data.divergences ?? []).map((item, index) => (
                    <li key={`${item.type}-${index}`}>
                      <strong>{item.title}</strong>
                      <p className="muted">{item.description}</p>
                      <p className="observability__meta">
                        Confiança: {((item.confidence ?? 0) * 100).toFixed(0)}% · Origem:{" "}
                        {(item.data_sources ?? []).join(", ") || "informações declaradas"}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">
                  Nenhuma divergência detectada com os dados disponíveis. Isso não
                  comprova conformidade legal; consulte o SICAR e faça vistoria.
                </p>
              )}
              <p className="muted observability__disclaimer">{car.data.disclaimer}</p>
            </>
          )}
        </div>
      ) : null}

      {tab === "credito" ? (
        <div role="tabpanel" className="observability__body">
          <p className="eyebrow">Clima × situação cadastral · apoio à análise</p>
          <h3>Indicador de atenção</h3>
          {credit.isLoading ? (
            <p className="muted">Calculando indicadores...</p>
          ) : credit.error || !credit.data ? (
            <p className="muted">Indicador indisponível para esta propriedade.</p>
          ) : (
            <>
              <div className="observability__headline">
                <span className="detail-badge">
                  {statusLabels[credit.data.level] ?? credit.data.level}
                </span>
                <span>
                  <strong>{(credit.data.score ?? 0).toFixed(0)}</strong> / 100
                </span>
                <span className="muted">
                  clima {(credit.data.climate_score ?? 0).toFixed(0)} · cadastral{" "}
                  {(credit.data.legal_score ?? 0).toFixed(0)} · confiança{" "}
                  {((credit.data.confidence ?? 0) * 100).toFixed(0)}%
                </span>
              </div>
              {(credit.data.factors ?? []).length > 0 ? (
                <ul className="observability__list">
                  {(credit.data.factors ?? []).map((factor) => (
                    <li key={`${factor.category}-${factor.code}`}>
                      <strong>{factor.title}</strong>
                      <p className="muted">{factor.description}</p>
                      <p className="observability__meta">
                        Origem: {factor.origin} · Método: {factor.method} · Data:{" "}
                        {factor.observed_at
                          ? new Date(factor.observed_at).toLocaleDateString("pt-BR")
                          : "não informada"}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Nenhum fator observado para este imóvel.</p>
              )}
              <p className="muted observability__disclaimer">{credit.data.disclaimer}</p>
            </>
          )}
        </div>
      ) : null}

      {tab === "safra" ? (
        <div role="tabpanel" className="observability__body">
          <CropPredictionPanel propertyId={propertyId} />
        </div>
      ) : null}

      {tab === "consulta" ? (
        <div role="tabpanel" className="observability__body">
          <p className="eyebrow">Corpus técnico e regulatório · citações explícitas</p>
          <h3>Consulta documental</h3>
          <form
            className="observability__form"
            onSubmit={(event) => {
              event.preventDefault();
              if (question.trim().length >= 3) {
                rag.mutate({ query: question.trim() });
              }
            }}
          >
            <label className="field">
              <span>Pergunta</span>
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ex.: Qual o percentual de Reserva Legal no Cerrado?"
                minLength={3}
              />
            </label>
            <button type="submit" className="button" disabled={rag.isPending}>
              {rag.isPending ? "Consultando..." : "Consultar"}
            </button>
          </form>
          {rag.error ? (
            <p className="status error" role="alert">
              Não foi possível concluir a consulta.
            </p>
          ) : null}
          {rag.data ? <RagResult result={rag.data} /> : null}
        </div>
      ) : null}
    </section>
  );
}

function RagResult({ result }: { result: RagQueryResponse }) {
  return (
    <div className="rag-result">
      <p className="rag-result__answer">{result.answer ?? ""}</p>
      <h4>Referências citadas</h4>
      <ul className="observability__list">
        {(result.citations ?? []).map((citation) => (
          <li key={citation.document_id}>
            {citation.url ? (
              <a href={citation.url} target="_blank" rel="noreferrer">
                <strong>{citation.title}</strong>
              </a>
            ) : (
              <strong>{citation.title}</strong>
            )}
            <p className="observability__meta">
              {citation.source} · {citation.section} · similaridade{" "}
              {(citation.score * 100).toFixed(0)}%
            </p>
            <p className="muted">{citation.excerpt}</p>
          </li>
        ))}
      </ul>
      <p className="muted observability__disclaimer">
        {result.disclaimer} Método: {result.method}. Estado: {result.validation_status}.
      </p>
    </div>
  );
}
