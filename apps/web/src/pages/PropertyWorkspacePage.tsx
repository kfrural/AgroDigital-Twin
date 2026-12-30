import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import type { MapOverlay } from "@/components/MapCanvas";
import PropertyAnalysisPanel from "@/components/PropertyAnalysisPanel";
import ObservabilityPanel from "@/components/ObservabilityPanel";
import TerrainPanel from "@/components/TerrainPanel";
import { useElements } from "@/hooks/useElements";
import { useProperty } from "@/hooks/useProperty";
import { useAlerts, useIndicators } from "@/hooks/useSignals";
import { useTerrain } from "@/hooks/useTerrain";
import PropertyDrawingView from "@/pages/PropertyDrawingView";
import PropertyPage from "@/pages/PropertyPage";

type WorkspaceView = "painel" | "desenho" | "analise";

export default function PropertyWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: property, isLoading, error } = useProperty(id);
  const { data: terrain } = useTerrain(id);
  const elementsQuery = useElements(id);
  const { indicators } = useIndicators(id);
  const { alerts } = useAlerts(id);
  const [activeLayers, setActiveLayers] = useState({
    vegetation: true,
    water: true
  });
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const requested = searchParams.get("view");
  // "mapa" é alias legado de "painel" usado por links antigos.
  const view: WorkspaceView =
    requested === "desenho"
      ? "desenho"
      : requested === "analise"
        ? "analise"
        : "painel";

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
        <div className="workspace-property-name">
          <strong>{property.name}</strong>
          <span>{[property.municipality, property.state].filter(Boolean).join(" · ") || "Localidade não informada"}</span>
        </div>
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
          <button
            id="workspace-tab-desenho"
            type="button"
            role="tab"
            aria-selected={view === "desenho"}
            aria-controls="workspace-panel-desenho"
            onClick={() => selectView("desenho")}
          >
            Desenho
          </button>
        </div>
      </header>

      {view === "desenho" ? (
        <section
          id="workspace-panel-desenho"
          role="tabpanel"
          aria-labelledby="workspace-tab-desenho"
          className="workspace-panel"
        >
          <PropertyDrawingView />
        </section>
      ) : (
        <>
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
              />
            )}
          </section>

          {id && view === "analise" ? (
            <>
              <ObservabilityPanel propertyId={id} />
              <TerrainPanel propertyId={id} />
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
