import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DashboardHero from "@/components/DashboardHero";
import DemoDataLoader from "@/components/DemoDataLoader";
import PropertyCard from "@/components/PropertyCard";
import GeoImportDialog from "@/components/GeoImportDialog";
import { useProperties, type PropertyFilters } from "@/hooks/useProperties";
import { ApiError } from "@/lib/api";
import { clearToken } from "@/lib/auth";

export default function PropertyGalleryPage() {
  const [filters, setFilters] = useState<PropertyFilters>({});
  const [showImportDialog, setShowImportDialog] = useState(false);
  const { properties, isLoading, error, refetch } = useProperties(filters);
  const unauthorized = error instanceof ApiError && error.status === 401;

  const handleImportSuccess = () => {
    setShowImportDialog(false);
    refetch();
  };

  useEffect(() => {
    if (unauthorized) {
      clearToken();
    }
  }, [unauthorized]);

  const errorMessage = unauthorized
    ? "Sessão expirada. Faça login novamente."
    : error instanceof ApiError && error.status === 0
      ? error.message
      : "Erro ao carregar propriedades.";

  return (
    <>
      <DashboardHero propertyCount={properties.length} />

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

      <div className="gallery-header action-row">
        <h2>Propriedades</h2>
        <div className="action-row">
          <DemoDataLoader onSuccess={refetch} />
          <button
            className="button secondary"
            type="button"
            onClick={() => setShowImportDialog(true)}
          >
            Importar GeoJSON/KML
          </button>
        </div>
      </div>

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

      <GeoImportDialog
        isOpen={showImportDialog}
        onClose={() => setShowImportDialog(false)}
        onSuccess={handleImportSuccess}
      />

      {!isLoading && !error && properties.length === 0 ? (
        <p className="muted empty-state">
          Nenhuma propriedade cadastrada. Comece criando a primeira.
        </p>
      ) : null}
    </>
  );
}
