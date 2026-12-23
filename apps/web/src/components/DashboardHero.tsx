import { useDashboardSummary } from "@/hooks/useObservability";

const areaFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2
});

const ndviFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3
});

export default function DashboardHero({
  propertyCount
}: {
  propertyCount: number;
}) {
  const { data, isLoading } = useDashboardSummary();
  const totalArea = data?.total_area_ha ?? 0;
  const alerts = data?.open_alerts_count ?? 0;
  const latestNdvi = data?.latest_ndvi;
  const count = data?.properties_count ?? propertyCount;

  return (
    <section className="dashboard-hero" aria-label="Resumo da operação">
      <div className="dashboard-hero__intro">
        <p className="eyebrow">Visão geral · dados observados</p>
        <h1>Minhas propriedades</h1>
        <p className="muted">
          Escolha uma propriedade para abrir o mapa, revisar sinais e acompanhar a
          evolução do território.
        </p>
      </div>
      <dl className="dashboard-kpis">
        <div className="dashboard-kpi">
          <dt>Área sob gestão</dt>
          <dd>{isLoading ? "—" : `${areaFormatter.format(totalArea)} ha`}</dd>
          <span className="muted">{count} propriedade(s)</span>
        </div>
        <div className="dashboard-kpi">
          <dt>Alertas abertos</dt>
          <dd>{isLoading ? "—" : alerts}</dd>
          <span className="muted">sinais para verificação</span>
        </div>
        <div className="dashboard-kpi">
          <dt>Último NDVI</dt>
          <dd>
            {isLoading
              ? "—"
              : latestNdvi != null
                ? ndviFormatter.format(latestNdvi)
                : "Sem dados"}
          </dd>
          <span className="muted">
            {data?.latest_ndvi_at
              ? new Date(data.latest_ndvi_at).toLocaleDateString("pt-BR")
              : "indicador de observação"}
          </span>
        </div>
        <div className="dashboard-kpi">
          <dt>Elementos mapeados</dt>
          <dd>{isLoading ? "—" : data?.total_elements_count ?? 0}</dd>
          <span className="muted">inventário territorial</span>
        </div>
      </dl>
      {data ? <p className="muted dashboard-hero__note">{data.disclaimer}</p> : null}
    </section>
  );
}
