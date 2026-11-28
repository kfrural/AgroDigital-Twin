import { useMemo } from "react";
import { useParams } from "react-router-dom";
import Dashboard from "@/components/Dashboard";
import MapCanvas from "@/components/MapCanvas";
import { useProperties } from "@/hooks/useProperties";
import type { Alert } from "@/types/api";

const EMPTY_ALERTS: Alert[] = [];

export default function PropertyPage() {
  const { id } = useParams<{ id: string }>();
  const { data: properties, isLoading, error } = useProperties();

  const property = useMemo(
    () => properties?.find((item) => item.id === id),
    [id, properties]
  );

  if (isLoading) {
    return <div className="status">Carregando propriedade...</div>;
  }

  if (error) {
    return <div className="status error">Erro ao carregar propriedade.</div>;
  }

  if (!property) {
    return <div className="status">Propriedade não encontrada.</div>;
  }

  return (
    <div className="stack">
      <Dashboard
        areaHa={property.area_ha}
        elementsCount={0}
        activitiesCount={property.activities.length}
        alerts={EMPTY_ALERTS}
        weatherSummary="Monitoramento climático pendente"
      />
      <section className="card">
        <h1>{property.name}</h1>
        <p className="muted">
          {property.municipality} · {property.activities.join(", ") || "Sem atividades"}
        </p>
      </section>
      <MapCanvas properties={[property]} />
    </div>
  );
}
