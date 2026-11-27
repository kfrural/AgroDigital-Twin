import type { Alert } from "@/types/api";

type DashboardProps = {
  areaHa: number;
  elementsCount: number;
  activitiesCount: number;
  alerts: Alert[];
  weatherSummary: string;
};

export default function Dashboard({
  areaHa,
  elementsCount,
  activitiesCount,
  alerts,
  weatherSummary
}: DashboardProps) {
  const openAlerts = alerts.filter((alert) => alert.status === "open").length;

  return (
    <section className="card" aria-labelledby="dashboard-title">
      <h2 id="dashboard-title">Painel</h2>
      <div className="dashboard-grid">
        <div className="metric">
          <span className="metric-label">Área</span>
          <span className="metric-value">{areaHa.toFixed(1)} ha</span>
        </div>
        <div className="metric">
          <span className="metric-label">Elementos</span>
          <span className="metric-value">{elementsCount}</span>
        </div>
        <div className="metric">
          <span className="metric-label">Atividades</span>
          <span className="metric-value">{activitiesCount}</span>
        </div>
        <div className="metric">
          <span className="metric-label">Alertas abertos</span>
          <span className="metric-value">{openAlerts}</span>
        </div>
        <div className="metric">
          <span className="metric-label">Clima</span>
          <span className="metric-value" style={{ fontSize: "1rem" }}>
            {weatherSummary}
          </span>
        </div>
      </div>
    </section>
  );
}
