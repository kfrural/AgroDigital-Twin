import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import LocationSearch from "@/components/LocationSearch";
import MapCanvas from "@/components/MapCanvas";
import PropertyForm, { type PropertyFormValues } from "@/components/PropertyForm";
import PropertyList from "@/components/PropertyList";
import { useCreateProperty } from "@/hooks/useProperty";
import { useProperties, type PropertyFilters } from "@/hooks/useProperties";
import { ApiError } from "@/lib/api";
import { clearToken } from "@/lib/auth";
import type { GeocodeResult } from "@/lib/geocode";

const areaFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2
});

function hasConsecutiveDuplicatePoints(points: [number, number][]): boolean {
  return points.some(
    (point, index) =>
      index > 0 &&
      point[0] === points[index - 1][0] &&
      point[1] === points[index - 1][1]
  );
}

export default function DashboardPage() {
  const [filters, setFilters] = useState<PropertyFilters>({});
  const { properties, isLoading, error, refetch } = useProperties(filters);
  const createProperty = useCreateProperty();
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [focusLocation, setFocusLocation] = useState<GeocodeResult | null>(null);

  const handleCreateProperty = (values: PropertyFormValues) => {
    if (draftPoints.length < 3) {
      setFormError("Desenhe pelo menos três vértices.");
      return;
    }
    if (hasConsecutiveDuplicatePoints(draftPoints)) {
      setFormError("Vértices consecutivos idênticos não são permitidos.");
      return;
    }
    setFormError(null);
    createProperty.mutate(
      {
        name: values.name,
        activities: values.activities,
        geometry_source: values.geometry_source,
        municipality: values.municipality || null,
        state: values.state || null,
        geometry: {
          type: "Polygon",
          coordinates: [[...draftPoints, draftPoints[0]]]
        }
      },
      { onSuccess: () => setDraftPoints([]) }
    );
  };

  const mutationError = createProperty.error as Error | null;
  const unauthorized =
    (error instanceof ApiError && error.status === 401) ||
    (createProperty.error instanceof ApiError && createProperty.error.status === 401);

  useEffect(() => {
    if (unauthorized) {
      clearToken();
    }
  }, [unauthorized]);

  const listingErrorMessage =
    error instanceof ApiError && error.status === 0
      ? error.message
      : "Erro ao carregar propriedades.";
  const alertMessage = unauthorized
    ? "Sessão expirada. Faça login novamente."
    : (formError ?? mutationError?.message ?? (error ? listingErrorMessage : null));
  const totalAreaHa = properties.reduce(
    (total, property) => total + property.area_ha,
    0
  );

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Propriedades acompanhadas</h1>
          <p className="muted">
            Desenhe o perímetro, abra a ficha e siga os elementos registrados.
          </p>
        </div>
      </header>
      <div className="page-grid">
        <div className="stack">
          {isLoading ? <div className="status">Carregando propriedades...</div> : null}
          <LocationSearch onSelect={setFocusLocation} />
          <MapCanvas
            properties={properties}
            draftPoints={draftPoints}
            onDraftChange={setDraftPoints}
            focusLocation={focusLocation}
          />
        </div>
        <aside className="stack dashboard-panel" aria-label="Ficha da propriedade">
          <PropertyForm
            perimeterPoints={draftPoints.length}
            submitLabel="Cadastrar propriedade"
            onSubmit={handleCreateProperty}
          />
          {alertMessage ? (
            <div className="status error" role="alert">
              {alertMessage}
              {unauthorized ? (
                <>
                  {" "}
                  <Link to="/login">Ir para login</Link>
                </>
              ) : null}
              {error && !unauthorized ? (
                <button
                  className="button"
                  type="button"
                  onClick={() => void refetch()}
                >
                  Tentar novamente
                </button>
              ) : null}
            </div>
          ) : null}
          <section className="card stack" aria-label="Resumo da listagem">
            <h3>Resumo da listagem</h3>
            <p className="muted">Contagem e área total da página carregada (até 100).</p>
            <dl className="stack">
              <div>
                <dt>Propriedades carregadas</dt>
                <dd className="mono">{properties.length}</dd>
              </div>
              <div>
                <dt>Área total</dt>
                <dd className="mono">{areaFormatter.format(totalAreaHa)} ha</dd>
              </div>
            </dl>
          </section>
          <PropertyList
            properties={properties}
            filters={filters}
            onFilterChange={setFilters}
          />
        </aside>
      </div>
    </>
  );
}
