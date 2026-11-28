import { useMemo, useState } from "react";
import Dashboard from "@/components/Dashboard";
import LayerPanel, { type LayerOption } from "@/components/LayerPanel";
import LocationSearch from "@/components/LocationSearch";
import MapCanvas from "@/components/MapCanvas";
import PropertyForm from "@/components/PropertyForm";
import SuggestionReview from "@/components/SuggestionReview";
import { useProperties } from "@/hooks/useProperties";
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
  const { data: properties, isLoading, error } = useProperties();
  const [layers, setLayers] = useState(INITIAL_LAYERS);
  const [suggestions, setSuggestions] = useState(INITIAL_SUGGESTIONS);
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);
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
        {error ? <div className="status error">Erro ao carregar propriedades.</div> : null}
        <LocationSearch onSelect={setFocusLocation} />
        <MapCanvas
          properties={visibleProperties}
          onPolygonChange={setDraftPoints}
          focusLocation={focusLocation}
        />
      </div>
      <div className="stack">
        <PropertyForm
          perimeterPoints={draftPoints.length}
          onSubmit={() => undefined}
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
