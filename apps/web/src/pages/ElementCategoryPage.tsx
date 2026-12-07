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

const WATER_KIND_BY_SLUG: Record<string, string> = {
  "water-point": "mina",
  lago: "lago",
  rio: "rio",
  mina: "mina",
  acude: "acude",
  "açude": "acude",
  poco: "poco"
};

const WATER_KIND_MODE: Record<string, "point" | "line" | "polygon"> = {
  mina: "point",
  acude: "polygon",
  lago: "polygon",
  rio: "line",
  poco: "polygon",
  bebedouro: "point",
  outro: "point"
};

export default function ElementCategoryPage() {
  const { id, categoria } = useParams<{ id: string; categoria: string }>();
  const normalizedCategoria = WATER_KIND_BY_SLUG[categoria ?? ""] ? "water-point" : categoria;
  const category = findElementCategory(normalizedCategoria);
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
      const effectiveCategoria = category?.slug ?? normalizedCategoria;
  const [waterKind, setWaterKind] = useState(
    effectiveCategoria === "road" ? "estrada" : WATER_KIND_BY_SLUG[categoria ?? ""] ?? "mina"
  );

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
    const attributes = category.slug === "water-point" ? { kind: waterKind } : {};
    createElement.mutate(
      {
        propertyId: id,
        payload: {
          category: category.slug,
          name: trimmedName || (category.slug === "water-point" ? (waterKind === "acude" ? "Açude" : waterKind.charAt(0).toUpperCase() + waterKind.slice(1)) : null),
          geometry: values.geometry,
          attributes,
          source_id: null,
          detection_method: "manual"
        }
      },
      { onSuccess: resetForm }
    );
  };


  ;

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
  const filteredElements = elementsQuery.elements.filter((element) => {
    if (category.slug === "water-point") {
      return ["water-point", "lago", "rio", "mina", "acude", "açude"].includes(element.category);
    }
    return element.category === category.slug;
  });
  const sourceElements = elementsQuery.elements.filter((element) =>
    ["pasture-fence", "paddock"].includes(element.category)
  );
  const busy = createElement.isPending || updateElement.isPending || deleteElement.isPending ;

  return (
    <div className="page-grid">
      <div className="stack">
        <MapCanvas
          properties={[property]}
          elements={category.slug === "paddock" ? [...sourceElements, ...filteredElements.filter(e => e.category === "paddock")] : filteredElements}
          selectionMode={
            category.slug === "paddock" || category.slug === "pasture-fence"
              ? "line"
              : category.slug === "water-point"
                ? WATER_KIND_MODE[waterKind] ?? "point"
                : category.selectionMode
          }
          selectedGeometry={geometry}
          pickableElementIds={category.slug === "paddock" || category.slug === "pasture-fence" ? sourceElements.map((e) => e.id) : null}
          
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
        {category.slug === "water-point" ? (
          <section className="card stack">
            <h2>Tipo de água</h2>
            <p className="muted">Ponto de água é a categoria principal. Escolha o subtipo.</p>
            <label className="stack">
              <span>Subtipo</span>
              <select
                value={waterKind}
                onChange={(event) => {
                  setWaterKind(event.target.value);
                  setGeometry(null);
                }}
              >
                <option value="mina">Mina / nascente (ponto)</option>
                <option value="acude">Açude (área)</option>
                <option value="lago">Lago (área)</option>
                <option value="rio">Rio / córrego (linha)</option>
                <option value="poco">Poço (área)</option>
                <option value="bebedouro">Bebedouro (ponto)</option>
                <option value="outro">Outro (ponto)</option>
              </select>
            </label>
            <p className="muted">
              {category.slug === "water-point"
                ? WATER_KIND_MODE[waterKind] === "polygon"
                  ? "Desenhe a área no mapa."
                  : WATER_KIND_MODE[waterKind] === "line"
                    ? "Desenhe a linha no mapa."
                    : "Marque o ponto no mapa."
                : category.slug === "road"
                  ? "Desenhe a estrada no mapa."
                  : category.selectionMode === "polygon"
                    ? "Selecione a área do elemento no mapa."
                    : "Selecione o ponto do elemento no mapa."}
            </p>
          </section>
        ) : null}
        {category.slug === "pasture-fence" || category.slug === "paddock" ? (
          <section className="card stack">
            <h2>{category.slug === "pasture-fence" ? "Cercar pasto" : "Dividir piquete"}</h2>
            <p className="muted">
              Desenhe {category.slug === "pasture-fence" ? "a cerca" : "a linha de divisão do piquete"} no mapa. 
              Para piquete, a linha deve cortar a área em dois partes.
            </p>
          </section>
        ) : null}
        {category.slug !== "paddock" && category.slug !== "pasture-fence" ? (
          <ElementForm
            name={name}
            geometry={geometry}
            selectionMode={
              category.slug === "water-point"
                ? WATER_KIND_MODE[waterKind] ?? "point"
                : category.slug === "road"
                  ? "line"
                  : category.selectionMode
            }
            submitLabel={editing ? "Salvar alterações" : "Salvar elemento"}
            busy={busy}
            onNameChange={setName}
            onSubmit={handleSubmit}
            onCancel={editing ? resetForm : undefined}
          />
        ) : null}
        {category.slug === "pasture-fence" ? (
          <p className="muted">Para cercar uma área nova inteira, use o desenho no mapa da propriedade.</p>
        ) : null}
        {alertMessage ? (
          <div className="status error" role="alert">
            {alertMessage}
          </div>
        ) : null}
      </div>
    </div>
  );
}
