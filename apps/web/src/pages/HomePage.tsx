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

function hasConsecutiveDuplicatePoints(points: [number, number][]): boolean {
  return points.some(
    (point, index) =>
      index > 0 &&
      point[0] === points[index - 1][0] &&
      point[1] === points[index - 1][1]
  );
}

export default function HomePage() {
  const [filters, setFilters] = useState<PropertyFilters>({});
  const { properties, isLoading, error } = useProperties(filters);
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

  const alertMessage = unauthorized
    ? "Sessão expirada. Faça login novamente."
    : (formError ??
      mutationError?.message ??
      (error ? "Erro ao carregar propriedades." : null));

  return (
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
      <div className="stack">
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
          </div>
        ) : null}
        <PropertyList
          properties={properties}
          filters={filters}
          onFilterChange={setFilters}
        />
      </div>
    </div>
  );
}
