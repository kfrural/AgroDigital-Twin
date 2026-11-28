import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Dashboard from "@/components/Dashboard";
import MapCanvas from "@/components/MapCanvas";
import PropertyForm, { type PropertyFormValues } from "@/components/PropertyForm";
import {
  useDeleteProperty,
  useProperty,
  useUpdateProperty,
  useUpdatePropertyGeometry
} from "@/hooks/useProperty";
import type { Alert } from "@/types/api";

const EMPTY_ALERTS: Alert[] = [];
const MIN_POLYGON_POINTS = 3;

export default function PropertyPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: property, isLoading, error } = useProperty(id);
  const updateProperty = useUpdateProperty();
  const updateGeometry = useUpdatePropertyGeometry();
  const deleteProperty = useDeleteProperty();
  const [draftPoints, setDraftPoints] = useState<[number, number][]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const geometryKey = JSON.stringify(property?.geometry ?? null);
  const initialGeometry = useMemo(() => property?.geometry, [geometryKey]);
  const mapProperties = useMemo(() => (property ? [property] : []), [property]);

  const handleMetadataSubmit = (values: PropertyFormValues) => {
    if (!id) {
      return;
    }
    setFormError(null);
    updateProperty.mutate({
      id,
      payload: {
        name: values.name,
        activities: values.activities,
        geometry_source: values.geometrySource
      }
    });
  };

  const handleGeometrySubmit = () => {
    if (!id) {
      return;
    }
    if (draftPoints.length < MIN_POLYGON_POINTS) {
      setFormError("Desenhe ao menos três vértices no mapa.");
      return;
    }
    setFormError(null);
    updateGeometry.mutate({
      id,
      geometry: {
        type: "Polygon",
        coordinates: [[...draftPoints, draftPoints[0]]]
      }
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

  if (isLoading) {
    return <div className="status">Carregando propriedade...</div>;
  }

  if (error) {
    return <div className="status error">Erro ao carregar propriedade.</div>;
  }

  if (!property) {
    return <div className="status">Propriedade não encontrada.</div>;
  }

  const mutationError =
    updateProperty.error ?? updateGeometry.error ?? deleteProperty.error;

  return (
    <div className="stack">
      <Dashboard
        areaHa={property.area_ha}
        elementsCount={0}
        activitiesCount={property.activities.length}
        alerts={EMPTY_ALERTS}
        weatherSummary="Monitoramento climático pendente"
      />
      <section className="card">
        <h1>{property.name}</h1>
        <p className="muted">
          {property.municipality ?? "Município não informado"} ·{" "}
          {property.activities.join(", ") || "Sem atividades"}
        </p>
      </section>
      <PropertyForm
        initialName={property.name}
        initialActivities={property.activities}
        initialGeometrySource={property.geometry_source}
        perimeterPoints={draftPoints.length}
        onSubmit={handleMetadataSubmit}
      />
      <section className="card stack" aria-labelledby="property-actions-title">
        <h3 id="property-actions-title">Ações da propriedade</h3>
        <button
          className="button primary"
          type="button"
          onClick={handleGeometrySubmit}
          disabled={updateGeometry.isPending}
        >
          Salvar geometria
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
            <button className="button danger" type="button" onClick={handleDelete}>
              Confirmar exclusão
            </button>
          </div>
        ) : null}
      </section>
      <MapCanvas
        properties={mapProperties}
        initialGeometry={initialGeometry}
        editable
        onPolygonChange={setDraftPoints}
      />
      {formError ? (
        <div className="status error" role="alert">
          {formError}
        </div>
      ) : null}
      {mutationError ? (
        <div className="status error" role="alert">
          {mutationError.message}
        </div>
      ) : null}
    </div>
  );
}
