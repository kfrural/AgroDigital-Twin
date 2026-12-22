import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import ElementForm, { type ElementFormValues } from "@/components/ElementForm";
import ElementList from "@/components/ElementList";
import MapCanvas from "@/components/MapCanvas";
import { useCreateElement, useDeleteElement, useElements, useUpdateElement, useValidateElement } from "@/hooks/useElements";
import { useProperty } from "@/hooks/useProperty";
import { apiGet, apiPost, ApiError } from "@/lib/api";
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

const PENDING_SUGGESTION_STATUSES = new Set(["pending_confirmation", "pending"]);

export default function ElementCategoryPage() {
  const { id, categoria } = useParams<{ id: string; categoria: string }>();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("edit");
  const normalizedCategoria = WATER_KIND_BY_SLUG[categoria ?? ""] ? "water-point" : categoria;
  const category = findElementCategory(normalizedCategoria);
  const propertyQuery = useProperty(id);
  const elementsQuery = useElements(id);
  const fenceList = (elementsQuery.data ?? []).filter((e) => e.category === "pasture-fence");
  const allFenceIds = fenceList.map((e) => e.id).join(",");
  const createElement = useCreateElement();
  const updateElement = useUpdateElement();
  const deleteElement = useDeleteElement();
  const validateElement = useValidateElement();
  const [handledEditId, setHandledEditId] = useState<string | null>(null);
  const [editing, setEditing] = useState<TerritoryElement | null>(null);
  const [name, setName] = useState("");
  const [geometry, setGeometry] = useState<GeoJsonGeometry | null>(null);
  const [attributes, setAttributes] = useState<Record<string, unknown>>({});
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [splitSourceId, setSplitSourceId] = useState<string>("property");
  const [splitNames, setSplitNames] = useState("Piquete 1, Piquete 2");
  const [splitBusy, setSplitBusy] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fenceMode, setFenceMode] = useState<"line" | "polygon">("line");
  const [paddockMode, setPaddockMode] = useState<"area" | "split">("area");
  const [derivedAreas, setDerivedAreas] = useState<Array<{ id: string; name: string; geometry: GeoJsonGeometry }>>([]);
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);
  const [selectedFenceIds, setSelectedFenceIds] = useState<string[]>([]);
  const effectiveCategoria = category?.slug ?? normalizedCategoria;
  const [waterKind, setWaterKind] = useState(
    effectiveCategoria === "road" ? "estrada" : WATER_KIND_BY_SLUG[categoria ?? ""] ?? "mina"
  );

  useEffect(() => {
    if (category?.slug !== "paddock") return;
    const ids = (elementsQuery.data ?? []).filter((e) => e.category === "pasture-fence").map((e) => e.id);
    setSelectedFenceIds((current) => {
      const valid = current.filter((id) => ids.includes(id));
      return valid.length > 0 ? valid : ids;
    });
  }, [category?.slug, allFenceIds, elementsQuery.data]);

  useEffect(() => {
    if (!id || category?.slug !== "paddock") return;
    let active = true;
    const qs = selectedFenceIds.length > 0 ? `?fence_ids=${encodeURIComponent(selectedFenceIds.join(","))}` : "";
    apiGet<{ features: Array<{ id: string; name: string; geometry: GeoJsonGeometry }> }>(`/properties/${id}/elements/paddock-areas${qs}`)
      .then((data) => { if (active) setDerivedAreas(data.features ?? []); })
      .catch(() => { if (active) setDerivedAreas([]); });
    return () => { active = false; };
  }, [id, category?.slug, allFenceIds, selectedFenceIds.join(",")]);

  const resetForm = () => {
    setEditing(null);
    setName("");
    setGeometry(null);
    setAttributes({});
    setFormError(null);
    setSuccessMessage(null);
    setSelectedAreaId(null);
  };

  const startEdit = (element: TerritoryElement) => {
    setEditing(element);
    setName(element.name ?? "");
    setGeometry(element.geometry);
    setAttributes(element.attributes ?? {});
    setFormError(null);
  };

  useEffect(() => {
    if (!editId || elementsQuery.isLoading || handledEditId === editId) {
      return;
    }
    const target = elementsQuery.elements.find((element) => element.id === editId);
    if (target) {
      startEdit(target);
      setHandledEditId(editId);
    }
  }, [editId, elementsQuery.elements, elementsQuery.isLoading, handledEditId]);

  const handleSubmit = (values: ElementFormValues) => {
    if (!id || !category) {
      return;
    }
    setFormError(null);
    const trimmedName = values.name.trim() || null;
    if (editing) {
      if (PENDING_SUGGESTION_STATUSES.has(editing.validation_status)) {
        validateElement.mutate(
          {
            propertyId: id,
            elementId: editing.id,
            payload: {
              status: "corrected",
              geometry: values.geometry,
              name: trimmedName,
              category: category.slug
            }
          },
          {
            onSuccess: () => {
              resetForm();
              setSuccessMessage("Sugestão corrigida e salva.");
            }
          }
        );
        return;
      }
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
    setSuccessMessage(null);
    const mergedAttributes = category.slug === "water-point"
      ? { ...values.attributes, kind: waterKind }
      : values.attributes;
    const defaultName = category.slug === "water-point"
      ? (waterKind === "acude" ? "Açude" : waterKind.charAt(0).toUpperCase() + waterKind.slice(1))
      : category.slug === "pasture-fence"
        ? "Cerca do pasto"
        : null;
    createElement.mutate(
      {
        propertyId: id,
        payload: {
          category: category.slug,
          name: trimmedName || defaultName,
          geometry: values.geometry,
          attributes: mergedAttributes,
          source_id: null,
          detection_method: "manual"
        }
      },
      { onSuccess: () => {
          const wasPaddock = category.slug === "paddock";
          resetForm();
          setSuccessMessage(category.slug === "pasture-fence" ? "Cerca salva com sucesso." : "Elemento salvo com sucesso.");
          if (wasPaddock) {
            void propertyQuery.refetch();
            void elementsQuery.refetch();
          }
        } }
    );
  };

  const handleSaveBoundaryFence = () => {
    if (!id || !category || category.slug !== "pasture-fence") return;
    const source = splitSourceId === "property" ? propertyQuery.data : sourceElements.find((e) => e.id === splitSourceId);
    const geom = source?.geometry;
    if (!geom || geom.type !== "Polygon") {
      setFormError("Selecione uma área válida para copiar o limite.");
      return;
    }
    const ring = geom.coordinates[0] as [number, number][];
    if (!Array.isArray(ring) || ring.length < 2) {
      setFormError("A área selecionada não possui limite válido.");
      return;
    }
    setFormError(null);
    setSuccessMessage(null);
    createElement.mutate(
      {
        propertyId: id,
        payload: {
          category: "pasture-fence",
          name: name.trim() || "Cerca do perímetro",
          geometry: fenceMode === "line" ? { type: "LineString", coordinates: ring } : geom,
          source_id: null,
          detection_method: "manual"
        }
      },
      { onSuccess: () => { resetForm(); setSuccessMessage("Cerca salva usando o limite existente."); } }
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

  const handleSplit = async () => {
    if (!id || !category || category.slug !== "paddock") return;
    if (!geometry || geometry.type !== "LineString") {
      setFormError("Desenhe uma linha de corte sobre a área cercada.");
      return;
    }
    const names = splitNames.split(",").map((item) => item.trim()).filter(Boolean);
    if (names.length < 2) {
      setFormError("Informe pelo menos dois nomes de piquetes, separados por vírgula.");
      return;
    }
    setFormError(null);
    setSuccessMessage(null);
    setSplitBusy(true);
    try {
      await apiPost(`/properties/${id}/elements/split-paddock`, {
        source_element_id: splitSourceId === "property" ? null : splitSourceId,
        split_line: geometry,
        names,
        category: "paddock"
      });
      setGeometry(null);
      setName("");
      setSuccessMessage("Piquetes criados com sucesso.");
      await propertyQuery.refetch();
      await elementsQuery.refetch();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao dividir a área.");
    } finally {
      setSplitBusy(false);
    }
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
    createElement.error ?? updateElement.error ?? deleteElement.error ?? validateElement.error;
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
  const busy = createElement.isPending || updateElement.isPending || deleteElement.isPending || validateElement.isPending || splitBusy;

  return (
    <div className="page-grid">
      <div className="stack">
        <MapCanvas
          properties={[property]}
          elements={category.slug === "paddock"
            ? [
                ...sourceElements.filter((e) => e.category === "pasture-fence").map((e) => ({ ...e, name: selectedFenceIds.includes(e.id) ? `${e.name || "Cerca"} (selecionada)` : e.name })),
                ...derivedAreas.map((area) => ({ id: area.id, property_id: property.id, source_id: null, category: "paddock", name: area.name, geometry: area.geometry, attributes: {}, confidence: null, detection_method: "derived", observed_at: null, validation_status: "validated", created_at: property.created_at })),
                ...filteredElements.filter((e) => e.category === "paddock")
              ]
            : filteredElements}
          selectionMode={
            category.slug === "paddock"
              ? (paddockMode === "split" ? "line" : undefined)
              : category.slug === "pasture-fence"
                ? fenceMode
                : category.slug === "water-point"
                  ? WATER_KIND_MODE[waterKind] ?? "point"
                  : category.selectionMode
          }
          selectedGeometry={geometry}
          selectedElementId={category.slug === "paddock" ? (selectedAreaId ?? null) : (category.slug === "pasture-fence" && splitSourceId !== "property" ? splitSourceId : null)}
          pickableElementIds={category.slug === "paddock" ? [...derivedAreas.map((a) => a.id), ...sourceElements.filter((e) => e.category === "pasture-fence").map((e) => e.id)] : category.slug === "pasture-fence" ? sourceElements.map((e) => e.id) : null}
          onElementPick={(category.slug === "paddock" || category.slug === "pasture-fence") ? (element) => {
            if (category.slug === "paddock") {
              const derived = derivedAreas.find((a) => a.id === element.id);
              if (derived) {
                setSelectedAreaId(derived.id);
                setGeometry(derived.geometry);
                setName((current) => current.trim() && selectedAreaId === derived.id ? current : derived.name);
                setSuccessMessage("Área selecionada. Dê o nome do piquete e salve.");
                return;
              }
              if (element.category === "pasture-fence") {
                setSelectedAreaId(null);
                setGeometry(null);
                setSelectedFenceIds((current) => current.includes(element.id) ? current.filter((id) => id !== element.id) : [...current, element.id]);
                setSuccessMessage("Cerca selecionada. Selecione as cercas que formam a área e depois clique no piquete gerado.");
                return;
              }
            }
            setSplitSourceId(element.id);
          } : undefined}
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
        {category.slug === "paddock" ? (
          <section className="card stack">
            <h2>Áreas cercadas disponíveis</h2>
            <p className="muted">A divisão usa uma área de origem. Registre cercas antes, ou use o perímetro da propriedade.</p>
            {sourceElements.length === 0 ? (
              <p className="muted">Nenhuma cerca/pasto registrado ainda. Você pode dividir o perímetro da propriedade.</p>
            ) : (
              <ul className="element-list">
                {sourceElements.map((element) => (
                  <li key={element.id}>
                    <button className={`button ${splitSourceId === element.id ? "primary" : ""}`} type="button" onClick={() => setSplitSourceId(element.id)}>
                      {(element.name || "Área sem nome") + " · " + (element.category === "pasture-fence" ? "cerca" : "piquete")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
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
            <p className="muted">Ponto de água é a categoria principal. Escolha o subtipo para marcar corretamente no mapa.</p>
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
              {WATER_KIND_MODE[waterKind] === "polygon"
                ? "Desenhe a área no mapa e depois salve."
                : WATER_KIND_MODE[waterKind] === "line"
                  ? "Desenhe a linha no mapa e depois salve."
                  : "Marque o ponto no mapa e depois salve."}
            </p>
          </section>
        ) : null}
        {category.slug === "pasture-fence" ? (
          <section className="card stack">
            <h2>Cercar pasto</h2>
            <p className="muted">Você pode desenhar só um trecho de cerca (linha) ou uma área fechada. Se a propriedade já está delimitada, copie o limite existente em vez de redesenhar tudo.</p>
            <div className="element-form-actions">
              <button className={`button ${fenceMode === "line" ? "primary" : ""}`} type="button" onClick={() => { setFenceMode("line"); setGeometry(null); }}>Trecho de cerca (linha)</button>
              <button className={`button ${fenceMode === "polygon" ? "primary" : ""}`} type="button" onClick={() => { setFenceMode("polygon"); setGeometry(null); }}>Área cercada (polígono)</button>
            </div>
            <label className="stack">
              <span>Usar limite existente</span>
              <select value={splitSourceId} onChange={(event) => setSplitSourceId(event.target.value)}>
                <option value="property">Perímetro da propriedade</option>
                {sourceElements.map((element) => (
                  <option key={element.id} value={element.id}>
                    {(element.name || "Área sem nome") + " · " + (element.category === "pasture-fence" ? "cerca" : "piquete")}
                  </option>
                ))}
              </select>
            </label>
            <div className="element-form-actions">
              <button className="button" type="button" onClick={() => {
                const source = splitSourceId === "property" ? property : sourceElements.find((e) => e.id === splitSourceId);
                const geom = source?.geometry;
                if (!geom || geom.type !== "Polygon") return;
                const ring = geom.coordinates[0] as [number, number][];
                if (!Array.isArray(ring) || ring.length < 2) return;
                setGeometry(fenceMode === "line" ? { type: "LineString", coordinates: ring } : geom);
                setSuccessMessage("Limite copiado. Ajuste se precisar e clique em Salvar cerca.");
              }}>Copiar limite selecionado</button>
              <button className="button primary" type="button" onClick={handleSaveBoundaryFence} disabled={busy}>Salvar cerca pelo limite</button>
              <button className="button" type="button" onClick={() => { setGeometry(null); setSuccessMessage(null); }} disabled={!geometry}>Limpar desenho</button>
            </div>
            <p className="muted">{fenceMode === "line" ? "Modo linha: desenhe apenas o trecho da cerca. Duplo clique conclui. Para usar toda a divisa já delimitada, clique em Copiar limite selecionado." : "Modo área: desenhe o polígono da área cercada ou copie um limite já existente."}</p>
          </section>
        ) : null}
        {category.slug === "paddock" ? (
          <section className="card stack">
            <h2>Piquete</h2>
            <p className="muted">O mapa mostra as cercas e as áreas formadas. Clique em uma área para colori-la, dê um nome e salve o piquete.</p>
            <div className="element-form-actions">
              <button className={`button ${paddockMode === "area" ? "primary" : ""}`} type="button" onClick={() => { setPaddockMode("area"); setGeometry(null); setSelectedAreaId(null); }}>Nomear áreas</button>
              <button className={`button ${paddockMode === "split" ? "primary" : ""}`} type="button" onClick={() => { setPaddockMode("split"); setGeometry(null); setSelectedAreaId(null); }}>Dividir com linha</button>
            </div>
            {paddockMode === "area" ? (
              <>
                <p className="muted">Selecione as cercas que formam o piquete. Quando a interseção formar uma área, clique nela e dê o nome.</p>
                <div className="element-form-actions">
                  <button className="button" type="button" onClick={() => setSelectedFenceIds(sourceElements.filter((e) => e.category === "pasture-fence").map((e) => e.id))}>Selecionar todas as cercas</button>
                  <button className="button" type="button" onClick={() => { setSelectedFenceIds([]); setSelectedAreaId(null); setGeometry(null); }}>Limpar seleção</button>
                </div>
                <p className="muted">Cercas selecionadas: {selectedFenceIds.length}</p>
                {derivedAreas.length > 0 ? (
                  <div className="element-form-actions">
                    {derivedAreas.map((area) => (
                      <button key={area.id} className={`button ${selectedAreaId === area.id ? "primary" : ""}`} type="button" onClick={() => {
                        setSelectedAreaId(area.id);
                        setGeometry(area.geometry);
                        setName((current) => current.trim() && selectedAreaId === area.id ? current : area.name);
                        setSuccessMessage("Área selecionada. Dê o nome do piquete e salve.");
                      }}>{area.name}</button>
                    ))}
                  </div>
                ) : <p className="muted">Nenhuma área formada ainda. Selecione mais cercas.</p>}
                <p className="geometry-status mono">{selectedAreaId ? `Área selecionada: ${name || "sem nome"}` : "Nenhuma área selecionada."}</p>
              </>
            ) : (
              <>
                <label className="stack">
                  <span>Área de origem</span>
                  <select value={splitSourceId} onChange={(event) => setSplitSourceId(event.target.value)}>
                    <option value="property">Perímetro da propriedade</option>
                    {sourceElements.map((element) => (
                      <option key={element.id} value={element.id}>
                        {(element.name || "Área sem nome") + " · " + (element.category === "pasture-fence" ? "cerca" : "piquete")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="stack">
                  <span>Nomes dos piquetes (separados por vírgula)</span>
                  <input value={splitNames} onChange={(event) => setSplitNames(event.target.value)} placeholder="Piquete 1, Piquete 2" />
                </label>
                <p className="geometry-status mono" data-testid="split-geometry-status">
                  {geometry?.type === "LineString" ? `Linha de corte pronta (${geometry.coordinates.length} pontos).` : "Nenhuma linha de corte desenhada."}
                </p>
                <div className="element-form-actions">
                  <button className="button primary" type="button" onClick={handleSplit} disabled={busy || !geometry || geometry.type !== "LineString"}>
                    {splitBusy ? "Dividindo..." : "Dividir em piquetes"}
                  </button>
                  <button className="button" type="button" onClick={() => setGeometry(null)} disabled={busy || !geometry}>Limpar linha</button>
                </div>
              </>
            )}
          </section>
        ) : null}
        {(category.slug !== "paddock" || paddockMode === "area") ? (
          <ElementForm
            category={category.slug}
            name={name}
            geometry={geometry}
            attributes={attributes}
            selectionMode={
              category.slug === "water-point"
                ? WATER_KIND_MODE[waterKind] ?? "point"
                : category.slug === "road"
                  ? "line"
                  : category.slug === "pasture-fence"
                    ? fenceMode
                    : category.slug === "paddock"
                      ? "polygon"
                      : category.selectionMode
            }
            submitLabel={editing ? "Salvar alterações" : category.slug === "pasture-fence" ? "Salvar cerca" : category.slug === "paddock" ? "Salvar piquete" : "Salvar elemento"}
            busy={busy}
            onNameChange={setName}
            onAttributesChange={setAttributes}
            onSubmit={handleSubmit}
            onCancel={editing ? resetForm : undefined}
          />
        ) : null}
        {alertMessage ? (
          <div className="status error" role="alert">
            {alertMessage}
          </div>
        ) : null}
        {successMessage ? (
          <div className="status" role="status">
            {successMessage}
          </div>
        ) : null}
      </div>
    </div>
  );
}
