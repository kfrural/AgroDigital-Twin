import { Link, useParams } from "react-router-dom";
import RecommendationList from "@/components/RecommendationList";
import { useAlerts, useIndicators } from "@/hooks/useSignals";
import { ApiError } from "@/lib/api";

export default function RecommendationsPage() {
  const { id } = useParams<{ id: string }>();
  const alertsQuery = useAlerts(id);
  const indicatorsQuery = useIndicators(id);

  const error = alertsQuery.error ?? indicatorsQuery.error;
  if (error) {
    const unauthorized = error instanceof ApiError && error.status === 401;
    return (
      <div className="status error" role="alert">
        <p>Erro ao carregar as recomendações.</p>
        {unauthorized ? <Link to="/login">Ir para login</Link> : null}
      </div>
    );
  }

  if (alertsQuery.isLoading || indicatorsQuery.isLoading) {
    return <div className="status">Carregando recomendações...</div>;
  }

  const alerts = alertsQuery.alerts;
  const indicators = indicatorsQuery.indicators;

  if (alerts.length === 0 && indicators.length === 0) {
    return (
      <div className="status">Nenhuma recomendação disponível para esta propriedade.</div>
    );
  }

  return (
    <div className="stack recommendations-page">
      <section className="card stack">
        <p className="eyebrow">Leitura da propriedade</p>
        <h1>Recomendações</h1>
        <p className="muted">
          Sinais de observação; não substituem diagnóstico de campo. Toda sugestão apresenta
          origem, data, método, confiança quando aplicável e estado de validação.
        </p>
      </section>
      <RecommendationList alerts={alerts} indicators={indicators} />
    </div>
  );
}
