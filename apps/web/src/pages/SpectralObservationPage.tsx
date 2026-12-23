import { Link, useParams } from "react-router-dom";
import SpectralIndices from "@/components/SpectralIndices";
import { useProperty } from "@/hooks/useProperty";
import { useSpectralIndices } from "@/hooks/useSpectralIndices";
import { ApiError } from "@/lib/api";

export default function SpectralObservationPage() {
  const { id } = useParams<{ id: string }>();
  const { data: property, isLoading, error } = useProperty(id);
  const spectralQuery = useSpectralIndices(id);

  const errorOr = error ?? spectralQuery.error;
  if (errorOr) {
    const unauthorized = errorOr instanceof ApiError && errorOr.status === 401;
    return (
      <div className="status error" role="alert">
        <p>Erro ao carregar a observação por satélite.</p>
        {unauthorized ? <Link to="/login">Ir para login</Link> : null}
      </div>
    );
  }

  if (isLoading || spectralQuery.isLoading) {
    return <div className="status">Carregando observação por satélite...</div>;
  }

  if (!property) {
    return <div className="status">Propriedade não encontrada.</div>;
  }

  return (
    <div className="stack observation-page">
      <section className="card stack">
        <div className="detail-breadcrumbs">
          <Link to={`/propriedades/${property.id}`}>Voltar à propriedade</Link>
        </div>
        <p className="eyebrow">Observação por satélite</p>
        <h1>Índices espectrais</h1>
        <p className="muted">
          NDVI e NDWI são indicadores de observação extraídos de imagens de
          satélite. Apoiam a decisão e não substituem vistoria técnica em campo.
        </p>
      </section>

      <SpectralIndices indices={spectralQuery.spectralIndices} />

      <section className="card stack">
        <p className="eyebrow">Sobre os índices</p>
        <ul className="element-list">
          <li className="card stack element-card">
            <div>
              <h3>NDVI — Índice de vegetação</h3>
              <p className="muted">
                (NIR − Vermelho) / (NIR + Vermelho). Valores próximos de 1
                sugerem vegetação densa e saudável.
              </p>
            </div>
          </li>
          <li className="card stack element-card">
            <div>
              <h3>NDWI — Índice de água</h3>
              <p className="muted">
                (Verde − NIR) / (Verde + NIR). Valores próximos de 1 sugerem
                corpos d'água ou solo muito úmido.
              </p>
            </div>
          </li>
        </ul>
        <p className="muted">
          Esses índices são indicadores de observação: nunca afirmam diagnóstico,
          produtividade ou regularização ambiental.
        </p>
      </section>
    </div>
  );
}
