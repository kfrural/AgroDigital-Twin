import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import LocationSearch from "@/components/LocationSearch";
import MapCanvas from "@/components/MapCanvas";
import PropertyForm, { type PropertyFormValues } from "@/components/PropertyForm";
import { useCreateProperty } from "@/hooks/useProperty";
import type { GeocodeResult } from "@/lib/geocode";

function hasConsecutiveDuplicatePoints(points: [number, number][]): boolean {
  return points.some(
    (point, index) =>
      index > 0 &&
      point[0] === points[index - 1][0] &&
      point[1] === points[index - 1][1]
  );
}

export default function NewPropertyPage() {
  const navigate = useNavigate();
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
      {
        onSuccess: (property) => navigate(`/propriedades/${property.id}`)
      }
    );
  };

  const mutationError = createProperty.error as Error | null;
  const errorMessage = formError ?? mutationError?.message ?? null;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Nova propriedade</h1>
          <p className="muted">
            Desenhe o perímetro e preencha os dados básicos para começar.
          </p>
        </div>
        <Link to="/" className="button">
          Voltar para a galeria
        </Link>
      </header>
      <div className="page-grid">
        <div className="stack">
          <LocationSearch onSelect={setFocusLocation} />
          <MapCanvas
            properties={[]}
            draftPoints={draftPoints}
            onDraftChange={setDraftPoints}
            focusLocation={focusLocation}
          />
        </div>
        <aside className="stack" aria-label="Cadastro da nova propriedade">
          {errorMessage ? (
            <div className="status error" role="alert">
              {errorMessage}
            </div>
          ) : null}
          <PropertyForm
            perimeterPoints={draftPoints.length}
            submitLabel="Criar propriedade"
            onSubmit={handleCreateProperty}
          />
        </aside>
      </div>
    </>
  );
}
