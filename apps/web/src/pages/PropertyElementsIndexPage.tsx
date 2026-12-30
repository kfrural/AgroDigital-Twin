import { Link, useParams } from "react-router-dom";
import { useElements } from "@/hooks/useElements";
import { useProperty } from "@/hooks/useProperty";
import { ApiError } from "@/lib/api";
import { elementCategories, type ElementSelectionMode } from "@/lib/elementCategories";

const MODE_LABELS: Record<ElementSelectionMode, string> = {
  point: "Ponto",
  line: "Linha",
  polygon: "Polígono"
};

export default function PropertyElementsIndexPage() {
  const { id } = useParams<{ id: string }>();
  const propertyQuery = useProperty(id);
  const elementsQuery = useElements(id);

  const error = propertyQuery.error ?? elementsQuery.error;
  if (error) {
    const unauthorized = error instanceof ApiError && error.status === 401;
    return (
      <div className="status error" role="alert">
        <p>Erro ao carregar os elementos da propriedade.</p>
        {unauthorized ? <Link to="/login">Ir para login</Link> : null}
      </div>
    );
  }

  if (propertyQuery.isLoading || elementsQuery.isLoading || !propertyQuery.data) {
    return <div className="status">Carregando elementos...</div>;
  }

  const property = propertyQuery.data;

  return (
    <div className="stack elements-index-page">
      <section className="card stack">
        <div className="detail-breadcrumbs">
          <Link to={`/propriedades/${property.id}`}>Voltar à propriedade</Link>
          <Link to={`/propriedades/${property.id}/detalhe`}>Desenho e dados</Link>
        </div>
        <p className="eyebrow">{property.name}</p>
        <h1>Elementos da propriedade</h1>
        <p className="muted">
          Escolha uma categoria para cadastrar, editar ou revisar elementos com origem,
          data, método, confiança quando aplicável e estado de validação.
        </p>
      </section>

      <section className="elements-index-grid" aria-label="Categorias de elementos">
        {elementCategories.map((category) => {
          const count = elementsQuery.elements.filter((element) => {
            if (category.slug === "water-point") {
              return ["water-point", "lago", "rio", "mina", "acude", "açude"].includes(element.category);
            }
            return element.category === category.slug;
          }).length;

          return (
            <Link
              key={category.slug}
              className="card stack elements-index-card"
              to={`/propriedades/${property.id}/elementos/${category.slug}`}
            >
              <span className="elements-index-card__main">
                <strong>{category.label}</strong>
                <span className="muted">{MODE_LABELS[category.selectionMode]}</span>
              </span>
              <span className="mono elements-index-card__count">
                {count} {count === 1 ? "registro" : "registros"}
              </span>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
