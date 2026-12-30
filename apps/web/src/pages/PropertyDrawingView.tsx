import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import PropertyDrawingEditor from "@/components/PropertyDrawingEditor";
import PropertyDrawingViewer from "@/components/PropertyDrawingViewer";
import ReportGenerator from "@/components/ReportGenerator";
import { SentinelProcessButton } from "@/components/SentinelProcessButton";
import { useAuth } from "@/hooks/useAuth";
import { useElements } from "@/hooks/useElements";
import { useProperty, useUpdatePropertyGeometry } from "@/hooks/useProperty";
import { useTerrain } from "@/hooks/useTerrain";
import { ApiError } from "@/lib/api";
import { downloadPropertyGeojson } from "@/lib/downloadGeojson";
import {
  elementCategories,
  elementCategoryColors,
  findElementCategory
} from "@/lib/elementCategories";
import {
  formatConfidence,
  formatDateTime,
  formatNumber,
  slugifyFilename,
  validationLabel
} from "@/lib/formatters";
import type { GeoJsonGeometry, TerritoryElement } from "@/types/api";

function categoryLabel(element: TerritoryElement): string {
  return findElementCategory(element.category)?.label ?? element.category;
}

function sourceLabel(element: TerritoryElement): string {
  const attrSource = element.attributes?.source;
  if (typeof attrSource === "string" && attrSource.trim()) {
    return attrSource;
  }
  return element.source_id ?? "Não informada";
}

function isSimulatedElement(element: TerritoryElement): boolean {
  return element.attributes?.simulated === true;
}

export default function PropertyDrawingView() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated } = useAuth();
  const { data: property, isLoading, error } = useProperty(id);
  const elementsQuery = useElements(id);
  const { data: terrain } = useTerrain(id);
  const updateGeometry = useUpdatePropertyGeometry();
  const [isEditing, setIsEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    elementId: string;
    nonce: number;
  } | null>(null);

  const handleDownload = async () => {
    if (!property || isDownloading) {
      return;
    }
    setDownloadError(null);
    setIsDownloading(true);
    try {
      await downloadPropertyGeojson(
        property.id,
        `propriedade-${slugifyFilename(property.name)}.geojson`
      );
    } catch {
      setDownloadError("Não foi possível baixar o GeoJSON.");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleFocusElement = (element: TerritoryElement) => {
    setSelectedElementId(element.id);
    setFocusRequest((prev) => ({
      elementId: element.id,
      nonce: (prev?.nonce ?? 0) + 1
    }));
  };

  const handleSaveGeometry = async (geometry: GeoJsonGeometry) => {
    if (!property) {
      return;
    }
    setEditError(null);
    try {
      await updateGeometry.mutateAsync({
        id: property.id,
        geometry,
        inferences: property.inferences
      });
      setIsEditing(false);
    } catch (err) {
      setEditError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível salvar o perímetro."
      );
    }
  };

  if (isLoading) {
    return <div className="status">Carregando propriedade...</div>;
  }

  if (error) {
    const unauthorized = error instanceof ApiError && error.status === 401;
    return (
      <div className="status error" role="alert">
        <p>Erro ao carregar propriedade.</p>
        {unauthorized || !isAuthenticated ? (
          <Link to="/login">Ir para login</Link>
        ) : null}
      </div>
    );
  }

  if (!property) {
    return <div className="status">Propriedade não encontrada.</div>;
  }

  const elements = elementsQuery.elements;
  const selectedElement =
    elements.find((element) => element.id === selectedElementId) ?? null;

  return (
    <div className="property-detail-page stack">
      {downloadError ? (
        <div className="status error" role="alert">
          {downloadError}
        </div>
      ) : null}

      <section className="card drawing-shell stack" aria-label="Visor de desenho técnico">
        {isEditing ? (
          <PropertyDrawingEditor
            geometry={property.geometry}
            onSave={handleSaveGeometry}
            onCancel={() => {
              setEditError(null);
              setIsEditing(false);
            }}
            isSaving={updateGeometry.isPending}
            error={editError}
          />
        ) : (
          <PropertyDrawingViewer
            property={property}
            elements={elements}
            terrain={terrain}
            selectedElementId={selectedElementId}
            onSelectElement={(element) => setSelectedElementId(element?.id ?? null)}
            focusRequest={focusRequest}
          />
        )}
        {selectedElement && !isEditing ? (
          <div className="detail-selected-banner" role="status" aria-label="Elemento selecionado">
            <div className="stack">
              <strong>{selectedElement.name ?? categoryLabel(selectedElement)}</strong>
              <span className="muted">
                {`${categoryLabel(selectedElement)} · Origem: ${sourceLabel(selectedElement)} · Validação: ${validationLabel(selectedElement.validation_status)}`}
              </span>
            </div>
            <div className="element-actions">
              <button
                className="button"
                type="button"
                onClick={() => handleFocusElement(selectedElement)}
              >
                Centralizar no desenho
              </button>
              <button
                className="button"
                type="button"
                onClick={() => setSelectedElementId(null)}
              >
                Limpar seleção
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <div className="drawing-actions action-row">
        <button
          className="button primary"
          type="button"
          onClick={handleDownload}
          disabled={isDownloading || isEditing}
        >
          {isDownloading ? "Baixando GeoJSON..." : "Baixar GeoJSON"}
        </button>
        <button
          className="button"
          type="button"
          onClick={() => {
            setEditError(null);
            setIsEditing((current) => !current);
          }}
        >
          {isEditing ? "Fechar edição" : "Editar perímetro"}
        </button>
        <SentinelProcessButton propertyId={property.id} />
      </div>

      <section className="card stack" aria-label="Relatório exportável da propriedade">
        <h2>Relatório</h2>
        <ReportGenerator
          propertyId={property.id}
          propertyName={property.name}
          disabled={isEditing}
        />
      </section>

      <dl className="card detail-summary-grid" aria-label="Medidas e situação da propriedade">
        <div>
          <dt>Área</dt>
          <dd className="mono">{formatNumber(property.area_ha)} ha</dd>
        </div>
        <div>
          <dt>Perímetro</dt>
          <dd className="mono">{formatNumber(property.perimeter_m)} m</dd>
        </div>
        <div>
          <dt>Origem do perímetro</dt>
          <dd>{property.geometry_source}</dd>
        </div>
        <div>
          <dt>Validação</dt>
          <dd>{validationLabel(property.validation_status)}</dd>
        </div>
      </dl>

      <section className="card stack" aria-labelledby="detail-elements-title">
        <div className="detail-section-header">
          <div>
            <h2 id="detail-elements-title">Elementos do território</h2>
            <p className="muted">
              Cada elemento exibe origem, data de observação, método, confiança e estado de validação.
            </p>
          </div>
          <nav className="element-shortcuts" aria-label="Gerenciar por categoria">
            {elementCategories.map((category) => (
              <Link
                key={category.slug}
                to={`/propriedades/${property.id}/elementos/${category.slug}`}
              >
                {category.label}
              </Link>
            ))}
          </nav>
        </div>

        {elements.length === 0 ? (
          <p className="muted">
            {elementsQuery.isLoading
              ? "Carregando elementos..."
              : "Nenhum elemento registrado."}
          </p>
        ) : (
          <ul className="element-list detail-element-grid">
            {elements.map((element) => {
              const color = elementCategoryColors[element.category] ?? "#1D2A22";
              const isSelected = selectedElementId === element.id;
              return (
                <li
                  key={element.id}
                  className={`card element-card stack${isSelected ? " detail-element-card--selected" : ""}`}
                  style={{ borderLeftColor: color }}
                >
                  <div className="detail-element-card__top">
                    <strong>{element.name ?? categoryLabel(element)}</strong>
                    <div className="detail-badges">
                      {isSimulatedElement(element) ? (
                        <span className="detail-badge detail-badge--simulated">Simulado</span>
                      ) : null}
                      <span className="detail-badge">{validationLabel(element.validation_status)}</span>
                    </div>
                  </div>
                  <dl className="element-meta">
                    <div>
                      <dt>Categoria</dt>
                      <dd>{categoryLabel(element)}</dd>
                    </div>
                    <div>
                      <dt>Origem</dt>
                      <dd className="mono">{sourceLabel(element)}</dd>
                    </div>
                    <div>
                      <dt>Data</dt>
                      <dd className="mono">{formatDateTime(element.observed_at)}</dd>
                    </div>
                    <div>
                      <dt>Método</dt>
                      <dd>{element.detection_method ?? "—"}</dd>
                    </div>
                    <div>
                      <dt>Confiança</dt>
                      <dd className="mono">
                        {element.confidence !== null
                          ? formatConfidence(element.confidence)
                          : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt>Validação</dt>
                      <dd>{validationLabel(element.validation_status)}</dd>
                    </div>
                  </dl>
                  <div className="element-actions">
                    <button
                      className="button"
                      type="button"
                      onClick={() => handleFocusElement(element)}
                    >
                      Centralizar no desenho
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {property.inferences.length > 0 ? (
        <section className="card stack" aria-labelledby="detail-inferences-title">
          <h2 id="detail-inferences-title">Inferências registradas pela API</h2>
          <p className="muted">
            Observações automáticas sujeitas à conferência do produtor; não afirmam diagnóstico ou regularização.
          </p>
          <ul className="element-list detail-element-grid">
            {property.inferences.map((inference) => (
              <li key={inference.id} className="card element-card stack">
                <div className="detail-element-card__top">
                  <strong>{inference.name ?? inference.category}</strong>
                  <div className="detail-badges">
                    {isSimulatedElement(inference) ? (
                      <span className="detail-badge detail-badge--simulated">Simulado</span>
                    ) : null}
                    <span className="detail-badge">{validationLabel(inference.validation_status)}</span>
                  </div>
                </div>
                <dl className="element-meta">
                  <div>
                    <dt>Categoria</dt>
                    <dd>{inference.category}</dd>
                  </div>
                  <div>
                    <dt>Origem</dt>
                    <dd className="mono">{sourceLabel(inference)}</dd>
                  </div>
                  <div>
                    <dt>Data</dt>
                    <dd className="mono">{formatDateTime(inference.observed_at)}</dd>
                  </div>
                  <div>
                    <dt>Método</dt>
                    <dd>{inference.detection_method ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Confiança</dt>
                    <dd className="mono">
                      {inference.confidence !== null
                        ? formatConfidence(inference.confidence)
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt>Validação</dt>
                    <dd>{validationLabel(inference.validation_status)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
