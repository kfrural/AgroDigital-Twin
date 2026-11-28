import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Dashboard from "@/components/Dashboard";
import LayerPanel, { type LayerOption } from "@/components/LayerPanel";
import LocationSearch from "@/components/LocationSearch";
import MapCanvas from "@/components/MapCanvas";
import PropertyForm, { type PropertyFormValues } from "@/components/PropertyForm";
import PropertyList from "@/components/PropertyList";
import SuggestionReview from "@/components/SuggestionReview";
import { useCreateProperty } from "@/hooks/useProperty";
import { useProperties, type PropertyFilters } from "@/hooks/useProperties";
import { ApiError } from "@/lib/api";
import { clearToken } from "@/lib/auth";
import type { GeocodeResult } from "@/lib/geocode";
import type { Alert, TerritoryElement } from "@/types/api";

const INITIAL_LAYERS: LayerOption[] = [
  { id: "properties", label: "Propriedades", enabled: true },
  { id: "vegetation", label: "Vegetação", enabled: true },
  { id: "water", label: "Recursos hídricos", enabled: false },
  { id: "infrastructure", label: "Infraestrutura", enabled: false }
];

const INITIAL_SUGGESTIONS: TerritoryElement[] = [
  {
    id: "s1",
    propertyId: "demo",
    type: "vegetation",
    name: "Vegetação densa",
    geometry: { type: "Point", coordinates: [-43.91, -19.91] },
    confidence: 0.82,
    status: "detected"
  },
  {
    id: "s2",
    propertyId: "demo",
    type: "water",
    name: "Reservatório identificado",
    geometry: { type: "Point", coordinates: [-43.92, -19.92] },
    confidence: 0.67,
    status: "detected"
  }
];

const SAMPLE_ALERTS: Alert[] = [
  {
    id: "a1",
    propertyId: "demo",
    severity: "medium",
    title: "Redução de vegetação",
    description: "Variação detectada em área de pastagem.",
    observedAt: "2026-11-20",
    status: "open"
  }
];

export default function HomePage() {
  const [filters, setFilters] = useState<PropertyFilters>({});
  const { data: properties, isLoading, error } = useProperties(filters);
  const createProperty = useCreateProperty();
  const [layers, setLayers] = useState(INITIAL_LAYERS);
  const [suggestions, setSuggestions] = useState(INITIAL_SUGGESTIONS);
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);
  const [draftResetKey, setDraftResetKey] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [focusLocation, setFocusLocation] = useState<GeocodeResult | null>(null);

  const visibleProperties = useMemo(() => {
    const enabled = layers.find((layer) => layer.id === "properties")?.enabled;
    return enabled ? properties ?? [] : [];
  }, [layers, properties]);

  const handleToggleLayer = (id: string) => {
    setLayers((current) =>
      current.map((layer) => (layer.id === id ? { ...layer, enabled: !layer.enabled } : layer))
    );
  };

  const updateSuggestion = (id: string, status: TerritoryElement["status"]) => {
    setSuggestions((current) =>
      current.map((item) => (item.id === id ? { ...item, status } : item))
    );
  };

  const handleCreateProperty = (values: PropertyFormValues) => {
    if (draftPoints.length < 3) {
      setFormError("Desenhe ao menos três vértices no mapa.");
      return;
    }
    setFormError(null);
    createProperty.mutate(
      {
        name: values.name,
        activities: values.activities,
        geometry_source: values.geometrySource,
        geometry: {
          type: "Polygon",
          coordinates: [[...draftPoints, draftPoints[0]]]
        }
      },
      {
        onSuccess: () => {
          setDraftPoints([]);
          setDraftResetKey((key) => key + 1);
        }
      }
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
        <Dashboard
          areaHa={visibleProperties.reduce((sum, property) => sum + property.area_ha, 0)}
          elementsCount={suggestions.length}
          activitiesCount={new Set(visibleProperties.flatMap((property) => property.activities)).size}
          alerts={SAMPLE_ALERTS}
          weatherSummary="Sem dados climáticos"
        />
        {isLoading ? <div className="status">Carregando propriedades...</div> : null}
        <LocationSearch onSelect={setFocusLocation} />
        <MapCanvas
          properties={visibleProperties}
          onPolygonChange={setDraftPoints}
          focusLocation={focusLocation}
          draftResetKey={draftResetKey}
        />
      </div>
      <div className="stack">
        <PropertyForm
          perimeterPoints={draftPoints.length}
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
          properties={properties ?? []}
          filters={filters}
          onFilterChange={setFilters}
        />
        <LayerPanel layers={layers} onToggle={handleToggleLayer} />
        <SuggestionReview
          suggestions={suggestions}
          onConfirm={(id) => updateSuggestion(id, "confirmed")}
          onCorrect={(id) => updateSuggestion(id, "corrected")}
          onReject={(id) => updateSuggestion(id, "rejected")}
        />
      </div>
    </div>
  );
}
