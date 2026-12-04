import { useParams, useSearchParams } from "react-router-dom";
import { useProperty } from "@/hooks/useProperty";
import PropertyDrawingView from "@/pages/PropertyDrawingView";
import PropertyPage from "@/pages/PropertyPage";

type WorkspaceView = "mapa" | "desenho";

export default function PropertyWorkspacePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: property, isLoading, error } = useProperty(id);
  const view: WorkspaceView =
    searchParams.get("view") === "desenho" ? "desenho" : "mapa";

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

      <section
        id={`workspace-panel-${view}`}
        role="tabpanel"
        aria-labelledby={`workspace-tab-${view}`}
        className="workspace-panel"
      >
        {view === "mapa" ? <PropertyPage /> : <PropertyDrawingView />}
      </section>
    </div>
  );
}
