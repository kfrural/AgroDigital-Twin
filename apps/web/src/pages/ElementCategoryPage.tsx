import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import ElementForm, { type ElementFormValues } from "@/components/ElementForm";
import ElementList from "@/components/ElementList";
import MapCanvas from "@/components/MapCanvas";
import { useCreateElement, useDeleteElement, useElements, useUpdateElement } from "@/hooks/useElements";
import { useProperty } from "@/hooks/useProperty";
import { ApiError } from "@/lib/api";
import { findElementCategory } from "@/lib/elementCategories";
import type { GeoJsonGeometry, TerritoryElement } from "@/types/api";

export default function ElementCategoryPage() {
  const { id, categoria } = useParams<{ id: string; categoria: string }>();
  const category = findElementCategory(categoria);
  const propertyQuery = useProperty(id);
  const elementsQuery = useElements(id);
  const createElement = useCreateElement();
  const updateElement = useUpdateElement();
  const deleteElement = useDeleteElement();
  const [editing, setEditing] = useState<TerritoryElement | null>(null);
  const [name, setName] = useState("");
  const [geometry, setGeometry] = useState<GeoJsonGeometry | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setEditing(null);
    setName("");
    setGeometry(null);
    setFormError(null);
  };

  const startEdit = (element: TerritoryElement) => {
    setEditing(element);
    setName(element.name ?? "");
    setGeometry(element.geometry);
    setFormError(null);
  };

  const handleSubmit = (values: ElementFormValues) => {
    if (!id || !category) {
      return;
    }
    setFormError(null);
    const trimmedName = values.name.trim() || null;
    if (editing) {
      updateElement.mutate(
        {
          propertyId: id,
          elementId: editing.id,
          payload: { name: trimmedName }
        },
        { onSuccess: resetForm }
      );
      return;
    }
    createElement.mutate(
      {
        propertyId: id,
        payload: {
          category: category.slug,
          name: trimmedName,
          geometry: values.geometry,
          source_id: null,
          detection_method: "manual"
        }
      },
      { onSuccess: resetForm }
    );
  };

  const handleDelete = () => {
    if (!id || !confirmingDeleteId) {
      return;
    }
    setFormError(null);
    deleteElement.mutate(
      { propertyId: id, elementId: confirmingDeleteId },
      {
        onSuccess: () => {
          setConfirmingDeleteId(null);
          if (editing?.id === confirmingDeleteId) {
            resetForm();
          }
        }
      }
    );
  };

  if (!category) {
    return <div className="status error">Categoria de elemento desconhecida.</div>;
  }

  const error = propertyQuery.error ?? elementsQuery.error;
  if (error) {
    const unauthorized = error instanceof ApiError && error.status === 401;
    return (
      <div className="status error" role="alert">
        <p>Erro ao carregar os elementos.</p>
        {unauthorized ? <Link to="/login">Ir para login</Link> : null}
      </div>
    );
  }

  if (propertyQuery.isLoading || elementsQuery.isLoading) {
    return <div className="status">Carregando elementos...</div>;
  }

  const property = propertyQuery.data;
  if (!property) {
    return <div className="status">Propriedade não encontrada.</div>;
  }

  const mutationError =
    createElement.error ?? updateElement.error ?? deleteElement.error;
  const alertMessage = formError ?? mutationError?.message ?? null;
  const filteredElements = elementsQuery.elements.filter(
    (element) => element.category === category.slug
  );
  const busy = createElement.isPending || updateElement.isPending || deleteElement.isPending;

  return (
    <div className="page-grid">
      <div className="stack">
        <MapCanvas
          properties={[property]}
          elements={filteredElements}
          selectionMode={category.selectionMode}
          selectedGeometry={geometry}
          onGeometryChange={setGeometry}
        />
        <ElementList
          elements={filteredElements}
          emptyMessage="Nenhum elemento desta categoria foi registrado."
          confirmingDeleteId={confirmingDeleteId}
          onEdit={startEdit}
          onDelete={(element) => setConfirmingDeleteId(element.id)}
          onConfirmDelete={handleDelete}
          onCancelDelete={() => setConfirmingDeleteId(null)}
        />
      </div>
      <div className="stack" aria-label={`Ficha de ${category.label}`}>
        <section className="card stack">
          <div className="detail-breadcrumbs">
            <Link to={`/propriedades/${property.id}`}>Voltar à propriedade</Link>
            <Link to={`/propriedades/${property.id}/detalhe`}>Ver desenho detalhado</Link>
          </div>
          <p className="eyebrow">{property.name}</p>
          <h1>{category.label}</h1>
          <p className="muted">Elementos observados e registrados nesta propriedade.</p>
        </section>
        <ElementForm
          name={name}
          geometry={geometry}
          selectionMode={category.selectionMode}
          submitLabel={editing ? "Salvar alterações" : "Salvar elemento"}
          busy={busy}
          onNameChange={setName}
          onSubmit={handleSubmit}
          onCancel={editing ? resetForm : undefined}
        />
        {alertMessage ? (
          <div className="status error" role="alert">
            {alertMessage}
          </div>
        ) : null}
      </div>
    </div>
  );
}
