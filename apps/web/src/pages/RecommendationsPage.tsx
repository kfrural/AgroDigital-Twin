import { Link, useParams } from "react-router-dom";
import NdviTimeSeriesChart from "@/components/NdviTimeSeriesChart";
import ObservabilityPanel from "@/components/ObservabilityPanel";
import RecommendationList from "@/components/RecommendationList";
import SpectralIndices from "@/components/SpectralIndices";
import WeatherForecastStrip from "@/components/WeatherForecastStrip";
import { useAlerts, useIndicators } from "@/hooks/useSignals";
import { useSpectralIndices } from "@/hooks/useSpectralIndices";
import { ApiError } from "@/lib/api";

export default function RecommendationsPage() {
  const { id } = useParams<{ id: string }>();
  const alertsQuery = useAlerts(id);
  const indicatorsQuery = useIndicators(id);
  const spectralQuery = useSpectralIndices(id);

  const error = alertsQuery.error ?? indicatorsQuery.error ?? spectralQuery.error;
  if (error) {
    const unauthorized = error instanceof ApiError && error.status === 401;
    return (
      <div className="status error" role="alert">
        <p>Erro ao carregar as recomendações.</p>
        {unauthorized ? <Link to="/login">Ir para login</Link> : null}
      </div>
    );
  }

  if (alertsQuery.isLoading || indicatorsQuery.isLoading || spectralQuery.isLoading) {
    return <div className="status">Carregando recomendações...</div>;
  }

  const alerts = alertsQuery.alerts;
  const indicators = indicatorsQuery.indicators;
  const spectralIndices = spectralQuery.spectralIndices;

  if (alerts.length === 0 && indicators.length === 0 && spectralIndices.length === 0) {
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
      <SpectralIndices indices={spectralIndices} />
      <NdviTimeSeriesChart propertyId={id} />
      <WeatherForecastStrip propertyId={id} />
      <RecommendationList alerts={alerts} indicators={indicators} />
      <ObservabilityPanel propertyId={id} />
      <section className="card stack">
        <Link to={`/propriedades/${id}/observacao`} className="button">
          Ver observação por satélite
        </Link>
      </section>
    </div>
  );
}
