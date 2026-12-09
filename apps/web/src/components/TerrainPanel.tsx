import { useTerrain } from "@/hooks/useTerrain";
import type { TerrainSnapshot } from "@/types/api";

const elevationFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 1
});

const statusLabels: Record<TerrainSnapshot["status"], string> = {
  ok: "Completo",
  partial: "Parcial",
  unavailable: "Indisponível"
};

function featureCount(collection: TerrainSnapshot["vegetation"]): string {
  const count = collection.features.length;
  return `${count} ${count === 1 ? "feição" : "feições"}`;
}

export default function TerrainPanel({ propertyId }: { propertyId: string }) {
  const { data, isLoading, error } = useTerrain(propertyId);

  return (
    <section className="card stack terrain-panel" aria-label="Dados de terreno">
      <div className="terrain-panel__header">
        <div>
          <h2>Terreno e cobertura</h2>
          <p className="muted">
            Indicadores de observação obtidos de fontes públicas. Não substituem
            levantamento de campo.
          </p>
        </div>
        {data ? (
          <span className={`terrain-status terrain-status--${data.status}`}>
            {statusLabels[data.status]}
          </span>
        ) : null}
      </div>

      {isLoading ? <p className="status">Carregando dados de terreno...</p> : null}
      {error ? (
        <p className="status error" role="alert">
          Não foi possível carregar os dados de terreno.
        </p>
      ) : null}

      {data ? (
        <>
          {data.stale ? (
            <p className="status" role="status">
              Dados podem estar desatualizados. A fonte externa não respondeu na
              última atualização.
            </p>
          ) : null}

          {data.status === "unavailable" && !data.topography ? (
            <p className="status">
              Terreno indisponível no momento. Nenhum valor foi estimado.
            </p>
          ) : null}

          {data.topography ? (
            <>
              <dl className="terrain-metrics" aria-label="Topografia">
                <div>
                  <dt>Elevação mínima</dt>
                  <dd>{elevationFormatter.format(data.topography.min_elevation_m)} m</dd>
                </div>
                <div>
                  <dt>Elevação máxima</dt>
                  <dd>{elevationFormatter.format(data.topography.max_elevation_m)} m</dd>
                </div>
                <div>
                  <dt>Elevação média</dt>
                  <dd>{elevationFormatter.format(data.topography.mean_elevation_m)} m</dd>
                </div>
                <div>
                  <dt>Relevo</dt>
                  <dd>{elevationFormatter.format(data.topography.relief_m)} m</dd>
                </div>
                <div>
                  <dt>Amostras analisadas</dt>
                  <dd>{data.topography.sample_count ?? data.topography.samples.length}</dd>
                </div>
              </dl>
              {data.topography.samples.length > 0 ? (
                <div className="stack">
                  <h3>Pontos importantes</h3>
                  <ul className="terrain-limitations" aria-label="Pontos de elevação">
                    {data.topography.samples.map((sample, index) => {
                      const isMax = sample.elevation_m === data.topography?.max_elevation_m;
                      const isMin = sample.elevation_m === data.topography?.min_elevation_m;
                      const label = isMax ? "Mais alto" : isMin ? "Mais baixo" : `Ponto ${index + 1}`;
                      return (
                        <li key={`${sample.latitude}-${sample.longitude}-${sample.elevation_m}-${index}`}>
                          <strong>{label}:</strong> {elevationFormatter.format(sample.elevation_m)} m
                          <span className="muted"> ({sample.latitude.toFixed(5)}, {sample.longitude.toFixed(5)})</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </>
          ) : null}

          <div className="terrain-counts">
            <div>
              <span>Vegetação</span>
              <strong>{featureCount(data.vegetation)}</strong>
            </div>
            <div>
              <span>Água</span>
              <strong>{featureCount(data.water)}</strong>
            </div>
            {data.sentinel?.ndvi ? (
              <div>
                <span>NDVI (Sentinel-2)</span>
                <strong>{data.sentinel.ndvi.value.toFixed(2)} {data.sentinel.ndvi.unit}</strong>
              </div>
            ) : null}
            {data.sentinel?.ndwi ? (
              <div>
                <span>NDWI (Sentinel-2)</span>
                <strong>{data.sentinel.ndwi.value.toFixed(2)} {data.sentinel.ndwi.unit}</strong>
              </div>
            ) : null}
          </div>

          {data.sources.length > 0 ? (
            <div className="stack">
              <h3>Fontes</h3>
              <ul className="terrain-sources">
                {data.sources.map((source) => (
                  <li key={`${source.name}-${source.url}`}>
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.name}
                    </a>{" "}
                    <span className="muted">
                      · {source.license} · {source.method}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {data.limitations.length > 0 ? (
            <div className="stack">
              <h3>Limitações</h3>
              <ul className="terrain-limitations">
                {data.limitations.map((limitation) => (
                  <li key={limitation}>{limitation}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
