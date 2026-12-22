import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PropertyCard from "@/components/PropertyCard";
import { useProperties, type PropertyFilters } from "@/hooks/useProperties";
import { ApiError } from "@/lib/api";
import { clearToken } from "@/lib/auth";

const areaFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2
});

export default function PropertyGalleryPage() {
  const [filters, setFilters] = useState<PropertyFilters>({});
  const { properties, isLoading, error, refetch } = useProperties(filters);
  const unauthorized = error instanceof ApiError && error.status === 401;

  useEffect(() => {
    if (unauthorized) {
      clearToken();
    }
  }, [unauthorized]);

  const totalAreaHa = properties.reduce(
    (total, property) => total + property.area_ha,
    0
  );
  const totalFiscalModuleHa = properties.reduce(
    (total, property) => total + (property.fiscal_module_ha ?? 0),
    0
  );
  const errorMessage = unauthorized
    ? "Sessão expirada. Faça login novamente."
    : error instanceof ApiError && error.status === 0
      ? error.message
      : "Erro ao carregar propriedades.";

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Minhas propriedades</h1>
          <p className="muted">
            Escolha uma propriedade para abrir o mapa ou continuar o desenho.
          </p>
        </div>
        <div className="gallery-summary">
          <span>
            <strong>{properties.length}</strong> propriedades
          </span>
          <span>
            <strong>{areaFormatter.format(totalAreaHa)}</strong> ha
          </span>
          {totalFiscalModuleHa > 0 ? (
            <span>
              <strong>{areaFormatter.format(totalFiscalModuleHa)}</strong> ha
              de módulo fiscal
            </span>
          ) : null}
        </div>
      </header>

      <section className="card stack" aria-label="Filtros da galeria">
        <div className="filter-grid">
          <label className="field">
            <span>Nome</span>
            <input
              value={filters.name ?? ""}
              onChange={(event) =>
                setFilters({ ...filters, name: event.target.value })
              }
              placeholder="Filtrar por nome"
            />
          </label>
          <label className="field">
            <span>Município</span>
            <input
              value={filters.municipality ?? ""}
              onChange={(event) =>
                setFilters({ ...filters, municipality: event.target.value })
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
                setFilters({
                  ...filters,
                  state: event.target.value.toUpperCase()
                })
              }
              placeholder="MG"
            />
          </label>
          <label className="field">
            <span>Classe</span>
            <select
              value={filters.size_class ?? ""}
              onChange={(event) =>
                setFilters({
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
      </section>

      {isLoading ? (
        <div className="status">Carregando propriedades...</div>
      ) : null}
      {error ? (
        <div className="status error" role="alert">
          {errorMessage}{" "}
          {unauthorized ? (
            <Link to="/login">Ir para login</Link>
          ) : (
            <button
              className="button"
              type="button"
              onClick={() => void refetch()}
            >
              Tentar novamente
            </button>
          )}
        </div>
      ) : null}

      <section className="property-gallery" aria-label="Propriedades">
        {properties.map((property) => (
          <PropertyCard key={property.id} property={property} />
        ))}
        <Link
          to="/propriedades/nova"
          className="property-card property-card--new"
          aria-label="Nova propriedade"
        >
          <span className="property-card__plus">+</span>
          <strong>Nova propriedade</strong>
          <span className="muted">Desenhar um novo perímetro</span>
        </Link>
      </section>

      {!isLoading && !error && properties.length === 0 ? (
        <p className="muted empty-state">
          Nenhuma propriedade cadastrada. Comece criando a primeira.
        </p>
      ) : null}
    </>
  );
}
