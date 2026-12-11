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

function formatGeneratedAt(value?: string): string {
  if (!value) return "não informada";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("pt-BR");
}

export default function TerrainPanel({ propertyId }: { propertyId: string }) {
  const { data, isLoading, error } = useTerrain(propertyId);

  return (
    <section className="card stack terrain-panel" aria-label="Dados de terreno">
      <div className="terrain-panel__header">
        <div>
          <p className="eyebrow">Relatório de terreno</p>
          <h2>Terreno, cobertura e evidências</h2>
          <p className="muted">
            Leitura técnica consolidada a partir das fontes disponíveis. Os dados abaixo são indicativos e servem para apoio de campo, planejamento e comparação temporal, sem substituir vistoria presencial.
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

          <div className="report-prose">
            <p>
              A leitura de terreno desta propriedade está classificada como <strong>{statusLabels[data.status]}</strong>.
              {data.generated_at ? <> A última geração registrada ocorreu em <strong className="mono">{formatGeneratedAt(data.generated_at)}</strong>.</> : " Não há data de geração registrada para esta leitura."}
              {" "}Esta seção reúne informações de topografia, cobertura vegetal, água superficial e observações de satélite quando disponíveis, com o objetivo de descrever o contexto físico da área em texto corrido e facilitar a interpretação operacional.
            </p>

            <p>
              {data.topography ? (
                <>
                  No recorte altimétrico, foram consideradas <strong className="mono">{data.topography.sample_count ?? data.topography.samples.length}</strong> amostras válidas.
                  A elevação mínima observada foi de {elevationFormatter.format(data.topography.min_elevation_m)} m, a máxima de {elevationFormatter.format(data.topography.max_elevation_m)} m e a elevação média de {elevationFormatter.format(data.topography.mean_elevation_m)} m.
                  O relevo estimado, calculado pela diferença entre os extremos amostrados, é de <strong className="mono">{elevationFormatter.format(data.topography.relief_m)} m</strong>.
                  {data.topography.method ? <> Método de cálculo: {data.topography.method}.</> : null}
                  {data.topography.validation_status ? <> Estado de validação da topografia: {data.topography.validation_status}.</> : null}
                  {" "}Esses valores ajudam a identificar pontos mais altos e mais baixos, apoiar decisões de acesso, drenagem, plantio e proteção de áreas sensíveis, mas não substituem levantamento topográfico profissional.
                </>
              ) : (
                <>
                  Não há topografia amostral disponível nesta leitura. Por isso, nenhum valor de elevação mínima, máxima, média ou relevo foi estimado.
                  A ausência de topografia pode ocorrer por indisponibilidade temporária da fonte, falta de cobertura para a área ou limitação da amostragem.
                </>
              )}
            </p>

            <p>
              Na cobertura territorial observada, a camada de vegetação apresenta {featureCount(data.vegetation)} e a camada de água apresenta {featureCount(data.water)}.
              {data.vegetation.features.length > 0 || data.water.features.length > 0
                ? " A presença dessas feições indica elementos mapeáveis na base consultada; a ausência não significa inexistência em campo, apenas ausência de registro na fonte usada nesta leitura."
                : " Como não há feições de vegetação ou água registradas nesta resposta, recomenda-se confirmar córregos, nascentes, reservatórios, matas e áreas úmidas diretamente em campo e complementar com cadastro manual quando necessário."}
            </p>

            <p>
              {data.sentinel?.ndvi || data.sentinel?.ndwi ? (
                <>
                  As observações orbitais disponíveis indicam
                  {data.sentinel?.ndvi ? <> NDVI de <strong className="mono">{data.sentinel.ndvi.value.toFixed(2)} {data.sentinel.ndvi.unit}</strong></> : null}
                  {data.sentinel?.ndvi && data.sentinel?.ndwi ? " e" : ""}
                  {data.sentinel?.ndwi ? <> NDWI de <strong className="mono">{data.sentinel.ndwi.value.toFixed(2)} {data.sentinel.ndwi.unit}</strong></> : null}
                  {" "}(fonte Sentinel-2). Esses índices são sinais de observação para apoio ao monitoramento e não representam diagnóstico agronômico, produtividade ou condição sanitária.
                </>
              ) : (
                <>
                  Não há índices Sentinel-2 (NDVI/NDWI) registrados nesta leitura. Quando processados, eles devem ser interpretados apenas como sinais de observação, sempre com data, método e validação.
                </>
              )}
            </p>

            {data.status === "unavailable" && !data.topography ? (
              <p>
                Terreno indisponível no momento. Nenhum valor foi estimado. A interface mantém os campos sem preenchimento artificial para evitar conclusões incorretas.
              </p>
            ) : null}
          </div>

          {data.topography ? (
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
          ) : null}

          {data.topography?.samples?.length ? (
            <div className="stack">
              <h3>Pontos importantes</h3>
              <p className="muted">Pontos amostrados usados na leitura altimétrica. Os destaques de maior e menor elevação ajudam a localizar extremos do relevo.</p>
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
