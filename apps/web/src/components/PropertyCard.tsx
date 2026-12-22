import { Link } from "react-router-dom";
import type { Property } from "@/types/api";

const areaFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const perimeterFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0
});

const activityLabels: Record<string, string> = {
  agricultura: "Agricultura",
  pecuaria: "Pecuária",
  mista: "Mista",
  hortifruti: "Hortifruti"
};

function activityLabel(activity: string): string {
  return activityLabels[activity] ?? activity;
}

export default function PropertyCard({ property }: { property: Property }) {
  return (
    <Link
      to={`/propriedades/${property.id}`}
      className="property-card"
      aria-label={`Abrir ${property.name}`}
    >
      <div className="property-card__header">
        <div>
          <h3>{property.name}</h3>
          <p className="muted">
            {property.municipality ?? "Município não informado"} ·{" "}
            {property.state ?? "UF não informada"}
          </p>
        </div>
        <span className="badge">{property.validation_status}</span>
      </div>
      <dl className="property-card__metrics">
        <div>
          <dt>Área</dt>
          <dd>{areaFormatter.format(property.area_ha)} ha</dd>
        </div>
        <div>
          <dt>Perímetro</dt>
          <dd>{perimeterFormatter.format(property.perimeter_m)} m</dd>
        </div>
        {property.fiscal_module_ha != null ? (
          <div>
            <dt>Módulo fiscal</dt>
            <dd>{areaFormatter.format(property.fiscal_module_ha)} ha</dd>
          </div>
        ) : null}
        <div>
          <dt>Elementos</dt>
          <dd>{property.element_count ?? 0}</dd>
        </div>
      </dl>
      <div className="property-card__activities">
        {property.activities.length > 0
          ? property.activities.map(activityLabel).join(" · ")
          : "Atividade não informada"}
      </div>
    </Link>
  );
}
