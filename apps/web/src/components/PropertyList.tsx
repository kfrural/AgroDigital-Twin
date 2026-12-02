import { useNavigate } from "react-router-dom";
import type { PropertyFilters } from "@/hooks/useProperties";
import type { Property } from "@/types/api";

type PropertyListProps = {
  properties: Property[];
  filters: PropertyFilters;
  onFilterChange: (filters: PropertyFilters) => void;
};

function formatArea(area: number): string {
  return area.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export default function PropertyList({
  properties,
  filters,
  onFilterChange
}: PropertyListProps) {
  const navigate = useNavigate();

  return (
    <section className="card" aria-labelledby="property-list-title">
      <h3 id="property-list-title">Propriedades</h3>
      <div className="stack">
        <label className="field">
          <span>Nome</span>
          <input
            value={filters.name ?? ""}
            onChange={(event) =>
              onFilterChange({ ...filters, name: event.target.value })
            }
            placeholder="Filtrar por nome"
          />
        </label>
        <label className="field">
          <span>Município</span>
          <input
            value={filters.municipality ?? ""}
            onChange={(event) =>
              onFilterChange({ ...filters, municipality: event.target.value })
            }
            placeholder="Filtrar por município"
          />
        </label>
        <label className="field">
          <span>Estado</span>
          <input
            value={filters.state ?? ""}
            maxLength={2}
            onChange={(event) =>
              onFilterChange({ ...filters, state: event.target.value.toUpperCase() })
            }
            placeholder="MG"
          />
        </label>
        <label className="field">
          <span>Classe</span>
          <select
            value={filters.size_class ?? ""}
            onChange={(event) =>
              onFilterChange({
                ...filters,
                size_class: event.target.value || undefined
              })
            }
          >
            <option value="">Todas</option>
            <option value="pequena">Pequena</option>
            <option value="media">Média</option>
            <option value="grande">Grande</option>
          </select>
        </label>
      </div>
      <ul className="list">
        {properties.length === 0 ? (
          <li className="list-item muted">Nenhuma propriedade cadastrada.</li>
        ) : (
          properties.map((property) => (
            <li key={property.id} className="list-item stack">
              <div>
                <strong>{property.name}</strong>
              </div>
              <div className="muted">
                {property.municipality ?? "Município não informado"} ·{" "}
                {property.state ?? "UF não informada"}
              </div>
              <div className="muted">
                Classe: {property.size_class ?? "não informada"}
              </div>
              <div className="mono">{formatArea(property.area_ha)} ha</div>
              <button
                className="button"
                type="button"
                onClick={() => navigate(`/propriedades/${property.id}`)}
              >
                Abrir
              </button>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
