import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import type { MapOverlay } from "@/components/MapCanvas";
import TerrainPanel from "@/components/TerrainPanel";
import { useProperty } from "@/hooks/useProperty";
import { useTerrain } from "@/hooks/useTerrain";
import PropertyDrawingView from "@/pages/PropertyDrawingView";
import PropertyPage from "@/pages/PropertyPage";

type WorkspaceView = "mapa" | "desenho";

export default function PropertyWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: property, isLoading, error } = useProperty(id);
  const { data: terrain } = useTerrain(id);
  const [activeLayers, setActiveLayers] = useState({
    vegetation: true,
    water: true
  });
  const view: WorkspaceView =
    searchParams.get("view") === "desenho" ? "desenho" : "mapa";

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
      <header className="page-header workspace-header">
        <div>
          <h1>{property.name}</h1>
          <p className="muted">
            {property.municipality ?? "Município não informado"}
            {property.state ? ` · ${property.state}` : ""} ·{" "}
            {property.activities.join(", ") || "Sem atividades"}
          </p>
        </div>
        <div
          className="workspace-tabs"
          role="tablist"
          aria-label="Visão da propriedade"
        >
          <button
            id="workspace-tab-mapa"
            type="button"
            role="tab"
            aria-selected={view === "mapa"}
            aria-controls="workspace-panel-mapa"
            onClick={() => selectView("mapa")}
          >
            Mapa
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

      {terrain ? (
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
        {view === "mapa" ? (
          <PropertyPage overlays={overlays} />
        ) : (
          <PropertyDrawingView />
        )}
      </section>

      {id ? <TerrainPanel propertyId={id} /> : null}
    </div>
  );
}
