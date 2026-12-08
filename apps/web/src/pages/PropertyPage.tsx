import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import MapCanvas, { type MapOverlay } from "@/components/MapCanvas";
import PropertyForm, { type PropertyFormValues } from "@/components/PropertyForm";
import { useAuth } from "@/hooks/useAuth";
import { useElements } from "@/hooks/useElements";
import {
  useDeleteProperty,
  useProperty,
  useUpdateProperty,
  useUpdatePropertyGeometry
} from "@/hooks/useProperty";
import { ApiError } from "@/lib/api";
import { downloadPropertyGeojson } from "@/lib/downloadGeojson";
import { elementCategories } from "@/lib/elementCategories";
import {
  formatConfidence,
  formatNumber,
  slugifyFilename,
  validationLabel
} from "@/lib/formatters";
import type { Property } from "@/types/api";

const MIN_POLYGON_POINTS = 3;

function hasConsecutiveDuplicate(points: [number, number][]): boolean {
  return points.some((point, index) => {
    if (index === 0) {
      return false;
    }
    const previous = points[index - 1];
    return previous[0] === point[0] && previous[1] === point[1];
  });
}

export default function PropertyPage({ overlays }: { overlays?: MapOverlay[] } = {}) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { data: property, isLoading, error } = useProperty(id);
  const elementsQuery = useElements(id);
  const updateProperty = useUpdateProperty();
  const updateGeometry = useUpdatePropertyGeometry();
  const deleteProperty = useDeleteProperty();
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [drawingAreaType, setDrawingAreaType] = useState<'pasture-fence' | 'water-point' | 'lago' | 'rio' | 'mina' | 'açude' | undefined>();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const demarcacao = params.get("demarcacao");
    const allowed = new Set(["pasture-fence", "water-point", "lago", "rio", "mina", "acude", "açude"]);
    if (demarcacao && allowed.has(demarcacao)) {
      setDrawingAreaType(demarcacao as "pasture-fence" | "water-point" | "lago" | "rio" | "mina" | "acude" | "açude");
    }
  }, []);

  const geometryKey = JSON.stringify(property?.geometry ?? null);
  const initialGeometry = useMemo(() => property?.geometry, [geometryKey]);
  const mapProperties = useMemo(() => (property ? [property] : []), [property]);

  const handleMetadataSubmit = (values: PropertyFormValues) => {
    if (!id || !property) {
      return;
    }
    setFormError(null);
    updateProperty.mutate({
      id,
      payload: {
        name: values.name.trim(),
        municipality: values.municipality.trim() || null,
        state: values.state.trim() || null,
        activities: values.activities,
        geometry_source: values.geometrySource,
        validation_status: property.validation_status,
        inferences: property.inferences
      }
    });
  };

  const handleGeometrySubmit = () => {
    if (!id || !property) {
      return;
    }
    if (draftPoints.length < MIN_POLYGON_POINTS) {
      setFormError("Desenhe ao menos três vértices no mapa.");
      return;
    }
    if (hasConsecutiveDuplicate(draftPoints)) {
      setFormError("Vértices consecutivos idênticos não são permitidos.");
      return;
    }
    const firstPoint = draftPoints[0];
    if (!firstPoint) {
      return;
    }
    setFormError(null);
    updateGeometry.mutate({
      id,
      geometry: {
        type: "Polygon",
        coordinates: [[...draftPoints, firstPoint]]
      },
      inferences: property.inferences
    });
  };

  const handleDelete = () => {
    if (!id) {
      return;
    }
    deleteProperty.mutate(id, {
      onSuccess: () => navigate("/")
    });
  };

  const handleDownloadGeojson = async () => {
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

  const mutationError =
    updateProperty.error ?? updateGeometry.error ?? deleteProperty.error;
  const alertMessage = formError ?? downloadError ?? mutationError?.message ?? null;

  const renderInferences = (inferences: Property["inferences"]) => (
    <section className="card stack" aria-labelledby="inferences-title">
      <h3 id="inferences-title">Inferências registradas pela API</h3>
      <p className="muted">
        Observações com origem e validação informadas pela API.
      </p>
      <ul className="stack">
        {inferences.map((inference) => (
          <li className="card" key={inference.id}>
            <h4>{inference.name ?? inference.category}</h4>
            <dl className="stack">
              <div>
                <dt>Categoria</dt>
                <dd>{inference.category}</dd>
              </div>
              <div>
                <dt>Origem</dt>
                <dd className="mono">{inference.source_id ?? "Não informada"}</dd>
              </div>
              <div>
                <dt>Data da observação</dt>
                <dd className="mono">
                  {inference.observed_at ?? "Não informada"}
                </dd>
              </div>
              <div>
                <dt>Método</dt>
                <dd>{inference.detection_method ?? "Não informado"}</dd>
              </div>
              <div>
                <dt>Confiança</dt>
                <dd className="mono">
                  {inference.confidence === null
                    ? "Não informada"
                    : formatConfidence(inference.confidence)}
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
  );

  return (
    <div className="page-grid">
      <div className="stack">
        <MapCanvas
          properties={mapProperties}
          elements={elementsQuery.elements}
          overlays={overlays}
          initialGeometry={initialGeometry}
          editable
          onPolygonChange={setDraftPoints}
        />
        {property.inferences.length > 0 ? renderInferences(property.inferences) : null}
      </div>
      <div className="stack" aria-label="Ficha da propriedade">
        <section className="card stack">
      <h1>{property.name}</h1>
      <div className="drawing-area-selector">
        <button
          className="button"
          type="button"
          aria-label="Selecionar tipo de área para demarcar"
          onClick={() => setDrawingAreaType(
            drawingAreaType === 'pasture-fence' ? undefined
            : drawingAreaType === 'water-point' ? 'pasture-fence'
            : 'water-point'
          )}
        >
          {drawingAreaType
            ? `Desenhar ${drawingAreaType === 'pasture-fence' ? 'cerca' : 'ponto de água'}`
            : 'Selecionar tipo de área'}
        </button>
        <div
          className="drawing-area-selector-menu"
          style={{display: drawingAreaType ? 'block' : 'none'}}
        >
          <button
            className="button"
            type="button"
            onClick={() => setDrawingAreaType('pasture-fence')}
          >
            Cercar pasto
          </button>
          <button
            className="button"
            type="button"
            onClick={() => setDrawingAreaType('water-point')}
          >
            Marcar ponto de água
          </button>
        </div>
        <div>
          <button
            className="button"
            type="button"
            onClick={() => setDrawingAreaType('lago')}
          >
            Lago
          </button>
          <button
            className="button"
            type="button"
            onClick={() => setDrawingAreaType('rio')}
          >
            Rio
          </button>
          <button
            className="button"
            type="button"
            onClick={() => setDrawingAreaType('mina')}
          >
            Mina
          </button>
          <button
            className="button"
            type="button"
            onClick={() => setDrawingAreaType('açude')}
          >
            Açude
          </button>
        </div>
      </div>
          <dl className="stack">
            <div>
              <dt>Área calculada pela API</dt>
              <dd className="mono">{formatNumber(property.area_ha)} ha</dd>
            </div>
            <div>
              <dt>Perímetro calculado pela API</dt>
              <dd className="mono">{formatNumber(property.perimeter_m)} m</dd>
            </div>
          </dl>
        </section>
        <PropertyForm
          initialName={property.name}
          initialActivities={property.activities}
          initialGeometrySource={property.geometry_source}
          initialMunicipality={property.municipality ?? ""}
          initialState={property.state ?? ""}
          perimeterPoints={draftPoints.length}
          submitLabel="Salvar dados"
          onSubmit={handleMetadataSubmit}
        />
        <section className="card stack" aria-labelledby="property-actions-title">
          <h3 id="property-actions-title">Ações da propriedade</h3>
          <nav className="element-shortcuts" aria-label="Elementos da propriedade">
            {elementCategories.map((category) => (
              <Link
                key={category.slug}
                to={`/propriedades/${property.id}/elementos/${category.slug}`}
              >
                {category.label}
              </Link>
            ))}
            <Link to={`/propriedades/${property.id}/recomendacoes`}>Recomendações</Link>
            <Link to={`/propriedades/${property.id}/detalhe`}>
              Ver desenho detalhado
            </Link>
          </nav>
          <button
            className="button primary"
            type="button"
            onClick={handleGeometrySubmit}
            disabled={updateGeometry.isPending}
          >
            Salvar geometria
          </button>
          <button
            className="button"
            type="button"
            onClick={handleDownloadGeojson}
            disabled={isDownloading}
          >
            {isDownloading ? "Baixando GeoJSON..." : "Baixar GeoJSON"}
          </button>
          <button
            className="button danger"
            type="button"
            onClick={() => setConfirmingDelete(true)}
            disabled={deleteProperty.isPending}
          >
            Excluir propriedade
          </button>
          {confirmingDelete ? (
            <div className="stack" role="alertdialog" aria-label="Confirmação de exclusão">
              <p>Excluir esta propriedade permanentemente?</p>
              <button
                className="button"
                type="button"
                onClick={() => setConfirmingDelete(false)}
              >
                Cancelar
              </button>
              <button
                className="button danger"
                type="button"
                onClick={handleDelete}
                disabled={deleteProperty.isPending}
              >
                Confirmar exclusão
              </button>
            </div>
          ) : null}
        </section>
        {alertMessage ? (
          <div className="status error" role="alert">
            {alertMessage}
          </div>
        ) : null}
      </div>
    </div>
  );
}
