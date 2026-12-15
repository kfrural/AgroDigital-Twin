import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import type { MapOverlay } from "@/components/MapCanvas";
import PropertyAnalysisPanel from "@/components/PropertyAnalysisPanel";
import TerrainPanel from "@/components/TerrainPanel";
import { useCreateElement, useElements } from "@/hooks/useElements";
import { useProperty } from "@/hooks/useProperty";
import { useAlerts, useIndicators } from "@/hooks/useSignals";
import { useTerrain } from "@/hooks/useTerrain";
import PropertyDrawingView from "@/pages/PropertyDrawingView";
import PropertyPage from "@/pages/PropertyPage";
import type { TerritoryElementCreatePayload } from "@/types/api";
import type { Property } from "@/types/api";

type WorkspaceView = "painel" | "analise";

function polygonCentroid(geometry: Property["geometry"]): [number, number] | null {
  const coords =
    geometry.type === "Polygon"
      ? geometry.coordinates[0]
      : geometry.type === "MultiPolygon"
        ? geometry.coordinates[0]?.[0]
        : null;
  if (!coords || coords.length === 0) return null;
  let x = 0
  let y = 0
  let n = 0
  for (const pt of coords) {
    if (Array.isArray(pt) && typeof pt[0] === "number" && typeof pt[1] === "number") {
      x += pt[0]
      y += pt[1]
      n += 1
    }
  }
  if (!n) return null
  return [x / n, y / n]
}

export default function PropertyWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: property, isLoading, error } = useProperty(id);
  const { data: terrain } = useTerrain(id);
  const elementsQuery = useElements(id);
  const { indicators } = useIndicators(id);
  const { alerts } = useAlerts(id);
  const createElement = useCreateElement();
  const [activeLayers, setActiveLayers] = useState({
    vegetation: true,
    water: true
  });
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoProgress, setDemoProgress] = useState<string>("");
  const requested = searchParams.get("view");
  const view: WorkspaceView = requested === "analise" ? "analise" : "painel";

  const overlays = useMemo<MapOverlay[]>(() => {
    if (!terrain) {
      return [];
    }
    const layers: MapOverlay[] = [
      {
        id: "vegetation",
        label: "Vegetação",
        data: terrain.vegetation as unknown as GeoJSON.FeatureCollection,
        color: "#4f7d4a"
      },
      {
        id: "water",
        label: "Água",
        data: terrain.water as unknown as GeoJSON.FeatureCollection,
        color: "#3d6f9e"
      }
    ];
    return layers.filter(
      (layer) => activeLayers[layer.id as keyof typeof activeLayers]
    );
  }, [activeLayers, terrain]);

  const toggleLayer = (layer: keyof typeof activeLayers) => {
    setActiveLayers((current) => ({ ...current, [layer]: !current[layer] }));
  };

  const selectView = (nextView: WorkspaceView) => {
    setSearchParams({ view: nextView });
  };

  // Keyboard shortcuts: 1 = Mapa e desenho, 2 = Análise e relatório
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === "1") selectView("painel");
      if (e.key === "2") selectView("analise");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectView]);

  const loadDemo = async () => {
    if (!property || !id) return;
    setDemoLoading(true);
    setDemoProgress("Calculando geometrias...");
    try {
      const centroid = polygonCentroid(property.geometry);
      const baseLat = centroid ? centroid[1] : -20.0;
      const baseLng = centroid ? centroid[0] : -44.0;
      const demoElements: TerritoryElementCreatePayload[] = [
        {
          category: "lavoura",
          name: "Lavoura de Soja - Talhão 1 (simulado)",
          geometry: {
            type: "Polygon",
            coordinates: [[
              [baseLng - 0.005, baseLat - 0.003],
              [baseLng - 0.002, baseLat - 0.003],
              [baseLng - 0.002, baseLat - 0.001],
              [baseLng - 0.005, baseLat - 0.001],
              [baseLng - 0.005, baseLat - 0.003]
            ]]
          },
          observed_at: new Date(Date.now() - 86400000 * 7).toISOString(),
          detection_method: "Simulação para demonstração",
          confidence: 0.85,
          source_id: "simulado",
          // validation_status is set server-side
          attributes: { simulated: true, crop: "Soja", area_ha: 12.5 }
        },
        {
          category: "paddock",
          name: "Piquete Norte - Pastagem (simulado)",
          geometry: {
            type: "Polygon",
            coordinates: [[
              [baseLng + 0.002, baseLat - 0.004],
              [baseLng + 0.006, baseLat - 0.004],
              [baseLng + 0.006, baseLat - 0.001],
              [baseLng + 0.002, baseLat - 0.001],
              [baseLng + 0.002, baseLat - 0.004]
            ]]
          },
          observed_at: new Date(Date.now() - 86400000 * 3).toISOString(),
          detection_method: "Simulação para demonstração",
          confidence: 0.75,
          source_id: "simulado",
          // validation_status is set server-side
          attributes: { simulated: true, livestock: "Bovinos", head_count: 50, area_ha: 18.2 }
        },
        {
          category: "casa",
          name: "Sede da propriedade (simulado)",
          geometry: {
            type: "Point",
            coordinates: [baseLng + 0.001, baseLat + 0.002]
          },
          observed_at: new Date().toISOString(),
          detection_method: "Cadastro manual simulado",
          confidence: 0.95,
          source_id: "simulado",
          // validation_status is set server-side
          attributes: { simulated: true, type: "Sede administrativa" }
        },
        {
          category: "agua",
          name: "Reservatório principal (simulado)",
          geometry: {
            type: "Point",
            coordinates: [baseLng - 0.003, baseLat + 0.001]
          },
          observed_at: new Date(Date.now() - 86400000 * 30).toISOString(),
          detection_method: "Detecção NDWI simulada",
          confidence: 0.8,
          source_id: "simulado",
          // validation_status is set server-side
          attributes: { simulated: true, type: "Reservatório", volume_m3: 5000 }
        },
        {
          category: "cerca",
          name: "Cerca perimetral norte (simulado)",
          geometry: {
            type: "LineString" as const,
            coordinates: [
              [baseLng - 0.005, baseLat + 0.005],
              [baseLng + 0.006, baseLat + 0.005]
            ]
          },
          observed_at: new Date().toISOString(),
          detection_method: "Delimitação manual simulada",
          confidence: 0.9,
          source_id: "simulado",
          // validation_status is set server-side
          attributes: { simulated: true, material: "Arame liso", length_m: 1100 }
        }
      ];
      for (let i = 0; i < demoElements.length; i++) {
        const el = demoElements[i];
        setDemoProgress(`Criando ${el.name}... (${i + 1}/${demoElements.length})`);
        await createElement.mutateAsync({ propertyId: id, payload: el });
      }
      setDemoProgress("Exemplo carregado com sucesso!");
      setTimeout(() => setDemoProgress(""), 2000);
    } catch (e) {
      console.error("Erro ao carregar demo:", e);
      setDemoProgress("Erro ao carregar exemplo");
      setTimeout(() => setDemoProgress(""), 3000);
    } finally {
      setDemoLoading(false);
    }
  };

  if (isLoading) {
    return <div className="status">Carregando propriedade...</div>;
  }

  if (error || !property) {
    return (
      <div className="status error" role="alert">
        Propriedade não encontrada.
      </div>
    );
  }

  return (
    <div className="workspace stack">
      <header className="workspace-topbar">
        <div
          className="workspace-tabs"
          role="tablist"
          aria-label="Visão da propriedade"
        >
          <button
            id="workspace-tab-painel"
            type="button"
            role="tab"
            aria-selected={view === "painel"}
            aria-controls="workspace-panel-painel"
            onClick={() => selectView("painel")}
          >
            Mapa e desenho
          </button>
          <button
            id="workspace-tab-analise"
            type="button"
            role="tab"
            aria-selected={view === "analise"}
            aria-controls="workspace-panel-analise"
            onClick={() => selectView("analise")}
          >
            Análise e relatório
          </button>
        </div>
        <div className="action-row">
          <button
            className="button secondary"
            type="button"
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.set("view", "analise");
              navigator.clipboard.writeText(url.toString());
            }}
            aria-label="Copiar link da análise"
            title="Copiar link da análise (view=analise)"
          >
            🔗 Copiar link da análise
          </button>
        </div>
      </header>

      {terrain && view === "painel" ? (
        <div className="terrain-layer-chips" aria-label="Camadas de terreno">
          <button
            type="button"
            aria-pressed={activeLayers.vegetation}
            onClick={() => toggleLayer("vegetation")}
          >
            Vegetação
            <span>{terrain.vegetation.features.length}</span>
          </button>
          <button
            type="button"
            aria-pressed={activeLayers.water}
            onClick={() => toggleLayer("water")}
          >
            Água
            <span>{terrain.water.features.length}</span>
          </button>
        </div>
      ) : null}

      <section
        id={`workspace-panel-${view}`}
        role="tabpanel"
        aria-labelledby={`workspace-tab-${view}`}
        className="workspace-panel"
      >
        {view === "painel" ? (
          <div className="workspace-split">
            <div className="workspace-split__map">
              <PropertyPage
                overlays={overlays}
                selectedElementId={selectedElementId}
                onSelectedElementIdChange={setSelectedElementId}
              />
            </div>
            <div className="workspace-split__drawing">
              <PropertyDrawingView />
            </div>
          </div>
        ) : (
          <PropertyAnalysisPanel
            property={property}
            elements={elementsQuery.elements}
            terrain={terrain}
            indicators={indicators}
            alerts={alerts}
            selectedElementId={selectedElementId}
            onSelectElement={setSelectedElementId}
            onLoadDemo={loadDemo}
            demoLoading={demoLoading}
            demoProgress={demoProgress}
          />
        )}
      </section>

      {id && view === "analise" ? <TerrainPanel propertyId={id} /> : null}
    </div>
  );
}
