import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { elementCategoryColors, findElementCategory } from "@/lib/elementCategories";
import { formatDateTime, formatNumber, validationLabel } from "@/lib/formatters";
import { downloadPropertyGeojson } from "@/lib/downloadGeojson";
import { slugifyFilename } from "@/lib/formatters";
import type { Alert, Indicator, Property, TerrainSnapshot, TerritoryElement } from "@/types/api";

type Props = {
  property: Property;
  elements: TerritoryElement[];
  terrain?: TerrainSnapshot | null;
  indicators: Indicator[];
  alerts: Alert[];
  selectedElementId?: string | null;
  onSelectElement?: (id: string | null) => void;
  onLoadDemo?: () => void;
  demoLoading?: boolean;
};

function categoryLabel(category: string): string {
  return findElementCategory(category)?.label ?? category;
}

function sourceSummary(terrain?: TerrainSnapshot | null): string {
  if (!terrain?.sources?.length) return "Sem fonte registrada";
  return terrain.sources.map((s) => s.name).join(", ");
}

function confidenceLabel(value: number | null | undefined): string {
  if (value === null || value === undefined) return "Não informada";
  return `${formatNumber(value * 100)}%`;
}

function sourceKindLabel(kind: string): string {
  const labels: Record<string, string> = {
    property: "Propriedade",
    element: "Elemento",
    indicator: "Indicador",
    alert: "Alerta",
    terrain: "Terreno"
  };
  return labels[kind] ?? kind;
}

export default function PropertyAnalysisPanel({
  property,
  elements,
  terrain,
  indicators,
  alerts,
  selectedElementId,
  onSelectElement,
  }: Props) {
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const [compareId, setCompareId] = useState<string>("");
  const selectedId = selectedElementId ?? internalSelectedId;
  const setSelectedId = (id: string | null) => {
    setInternalSelectedId(id);
    onSelectElement?.(id);
  };

  const byCategory = useMemo(() => {
    const counts = new Map<string, number>();
    for (const el of elements) {
      counts.set(el.category, (counts.get(el.category) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);
  }, [elements]);

  const selected = elements.find((e) => e.id === selectedId) ?? null;
  const compare = elements.find((e) => e.id === compareId) ?? null;
  const vegCount = terrain?.vegetation?.features?.length ?? 0;
  const waterCount = terrain?.water?.features?.length ?? 0;
  const sortedIndicators = [...indicators].sort((a, b) =>
    (b.computed_at ?? "").localeCompare(a.computed_at ?? "")
  );
  const latestIndicators = sortedIndicators.slice(0, 8);
  const indicatorSeries = Array.from(
    sortedIndicators.reduce((map, ind) => {
      const list = map.get(ind.code) ?? [];
      list.push(ind);
      map.set(ind.code, list);
      return map;
    }, new Map<string, Indicator[]>())
  ).map(([code, items]) => {
    const [latest, previous] = items;
    const delta = previous ? latest.value - previous.value : null;
    return { code, latest, previous, delta, count: items.length };
  });
  const pendingElements = elements.filter((el) => el.validation_status !== "validated").length;
  const simulatedElements = elements.filter((el) => el.attributes?.simulated === true).length;
  const evidenceRows = [
    {
      kind: "property",
      name: property.name,
      source: property.geometry_source || "Não informada",
      date: property.created_at,
      method: "Cadastro de perímetro",
      confidence: null,
      validation: property.validation_status
    },
    ...elements.map((el) => ({
      kind: "element",
      name: el.name ?? categoryLabel(el.category),
      source: el.source_id ?? "Não informada",
      date: el.observed_at ?? el.created_at,
      method: el.detection_method ?? "Não informado",
      confidence: el.confidence,
      validation: el.validation_status
    })),
    ...latestIndicators.map((ind) => ({
      kind: "indicator",
      name: `${ind.code} (${ind.unit})`,
      source: ind.source_id ?? "Não informada",
      date: ind.computed_at,
      method: ind.method ?? "Não informado",
      confidence: null,
      validation: ind.validation_status
    })),
    ...alerts.map((alert) => ({
      kind: "alert",
      name: alert.title,
      source: "Regra interna",
      date: alert.created_at,
      method: "Regra de alerta",
      confidence: alert.confidence ?? null,
      validation: alert.validation_status
    }))
  ].slice(0, 18);

  return (
    <div className="analysis-panel stack">
      <section className="card stack">
        <div className="page-header compact-header">
          <div>
            <p className="eyebrow">Análise geográfica</p>
            <h2>Leitura do território</h2>
            <p className="muted">
              Resumo baseado em geometria cadastrada, camadas de terreno e observações registradas. Os sinais apoiam a decisão e não substituem vistoria técnica.
            </p>
          </div>
        </div>
        <dl className="detail-stats">
          <div><dt>Área</dt><dd className="mono">{formatNumber(property.area_ha)} ha</dd></div>
          <div><dt>Perímetro</dt><dd className="mono">{formatNumber(property.perimeter_m)} m</dd></div>
          <div><dt>Elementos</dt><dd className="mono">{elements.length}</dd></div>
          <div><dt>Validação</dt><dd>{validationLabel(property.validation_status)}</dd></div>
          <div><dt>Pendentes</dt><dd className="mono">{pendingElements}</dd></div>
          <div><dt>Dados simulados</dt><dd className="mono">{simulatedElements}</dd></div>
        </dl>
      </section>

      <div className="detail-grid">
        <section className="card stack" aria-labelledby="composition-title">
          <h3 id="composition-title">Composição por área</h3>
          {byCategory.length === 0 ? (
            <p className="muted">Nenhum elemento cadastrado. Cadastre lavouras, piquetes, cercas ou pontos de água para comparar áreas.</p>
          ) : (
            <ul className="analysis-list">
              {byCategory.map((item) => (
                <li key={item.category} className="analysis-list__item">
                  <span className="analysis-swatch" style={{ background: elementCategoryColors[item.category] ?? "#6b7c6f" }} aria-hidden="true" />
                  <span>{categoryLabel(item.category)}</span>
                  <strong className="mono">{item.count}</strong>
                </li>
              ))}
            </ul>
          )}
          <div className="action-row">
            <Link className="button" to={`/propriedades/${property.id}/elementos/lavoura`}>Abrir lavouras</Link>
            <Link className="button" to={`/propriedades/${property.id}/elementos/paddock`}>Abrir piquetes</Link>
          </div>
        </section>

        <section className="card stack" aria-labelledby="terrain-title">
          <h3 id="terrain-title">Evidências do terreno</h3>
          {!terrain ? (
            <p className="muted">Sem leitura de terreno carregada.</p>
          ) : (
            <dl className="stack">
              <div><dt>Estado</dt><dd>{terrain.status === "ok" ? "Completo" : terrain.status === "partial" ? "Parcial" : "Indisponível"}</dd></div>
              <div><dt>Fonte</dt><dd>{sourceSummary(terrain)}</dd></div>
              <div><dt>Gerado em</dt><dd className="mono">{terrain.generated_at ? formatDateTime(terrain.generated_at) : "Não informado"}</dd></div>
              <div><dt>Vegetação (feições)</dt><dd className="mono">{vegCount}</dd></div>
              <div><dt>Água (feições)</dt><dd className="mono">{waterCount}</dd></div>
              <div><dt>Altitude</dt><dd className="mono">{terrain.topography ? `${formatNumber(terrain.topography.min_elevation_m)}–${formatNumber(terrain.topography.max_elevation_m)} m (média ${formatNumber(terrain.topography.mean_elevation_m)} m)` : "Sem amostras"}</dd></div>
              <div><dt>Validação topografia</dt><dd>{terrain.topography ? validationLabel(terrain.topography.validation_status) : "Não disponível"}</dd></div>
            </dl>
          )}
          {terrain?.limitations?.length ? (
            <p className="muted">Limitações: {terrain.limitations.join(" ")}</p>
          ) : null}
        </section>
      </div>

      <div className="detail-grid">
        <section className="card stack" aria-labelledby="areas-title">
          <h3 id="areas-title">Áreas cadastradas</h3>
          {elements.length === 0 ? (
            <p className="muted">Sem áreas cadastradas.</p>
          ) : (
            <ul className="analysis-elements">
              {elements.map((el) => (
                <li key={el.id}>
                  <button
                    type="button"
                    className={`analysis-element ${selectedId === el.id ? "active" : ""}`}
                    onClick={() => setSelectedId(el.id)}
                    aria-pressed={selectedId === el.id}
                  >
                    <span className="analysis-swatch" style={{ background: elementCategoryColors[el.category] ?? "#6b7c6f" }} aria-hidden="true" />
                    <span className="analysis-element__name">{el.name ?? categoryLabel(el.category)}</span>
                    <span className="muted">{categoryLabel(el.category)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card stack" aria-labelledby="selection-title">
          <h3 id="selection-title">Detalhe da área selecionada</h3>
          {!selected ? (
            <p className="muted">Selecione uma área para ver origem, data, método e validação.</p>
          ) : (
            <dl className="stack">
              <div><dt>Nome</dt><dd>{selected.name ?? "Sem nome"}</dd></div>
              <div><dt>Categoria</dt><dd>{categoryLabel(selected.category)}</dd></div>
              <div><dt>Validação</dt><dd>{validationLabel(selected.validation_status)}</dd></div>
              <div><dt>Confiança</dt><dd className="mono">{selected.confidence === null ? "Não informada" : formatNumber(selected.confidence * 100) + "%"}</dd></div>
              <div><dt>Método</dt><dd>{selected.detection_method ?? "Não informado"}</dd></div>
              <div><dt>Observado em</dt><dd className="mono">{selected.observed_at ? formatDateTime(selected.observed_at) : "Não informado"}</dd></div>
              <div><dt>Origem</dt><dd className="mono">{selected.source_id ?? "Não informada"}</dd></div>
              {selected.attributes?.simulated === true ? <div><dt>Aviso</dt><dd>Dado simulado para demonstração.</dd></div> : null}
            </dl>
          )}
        </section>
      </div>

      <section className="card stack" aria-labelledby="compare-title">
        <h3 id="compare-title">Comparação entre áreas</h3>
        <p className="muted">Compare registros cadastrados. A comparação usa apenas metadados disponíveis; não estima produção nem diagnóstico.</p>
        {elements.length < 2 ? (
          <p className="muted">Cadastre ao menos duas áreas para comparar.</p>
        ) : (
          <div className="stack">
            <label className="field">
              <span>Comparar com</span>
              <select value={compareId} onChange={(e) => setCompareId(e.target.value)}>
                <option value="">Selecione uma área</option>
                {elements.filter((el) => el.id !== selectedId).map((el) => (
                  <option key={el.id} value={el.id}>{el.name ?? categoryLabel(el.category)} ({categoryLabel(el.category)})</option>
                ))}
              </select>
            </label>
            {selected && compare ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Campo</th><th>{selected.name ?? "Área A"}</th><th>{compare.name ?? "Área B"}</th></tr></thead>
                  <tbody>
                    <tr><td>Categoria</td><td>{categoryLabel(selected.category)}</td><td>{categoryLabel(compare.category)}</td></tr>
                    <tr><td>Validação</td><td>{validationLabel(selected.validation_status)}</td><td>{validationLabel(compare.validation_status)}</td></tr>
                    <tr><td>Confiança</td><td className="mono">{confidenceLabel(selected.confidence)}</td><td className="mono">{confidenceLabel(compare.confidence)}</td></tr>
                    <tr><td>Método</td><td>{selected.detection_method ?? "Não informado"}</td><td>{compare.detection_method ?? "Não informado"}</td></tr>
                    <tr><td>Observado em</td><td className="mono">{selected.observed_at ? formatDateTime(selected.observed_at) : "Não informado"}</td><td className="mono">{compare.observed_at ? formatDateTime(compare.observed_at) : "Não informado"}</td></tr>
                    <tr><td>Origem</td><td className="mono">{selected.source_id ?? "Não informada"}</td><td className="mono">{compare.source_id ?? "Não informada"}</td></tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">Selecione uma área na lista e outra no comparador.</p>
            )}
          </div>
        )}
      </section>

      <section className="card stack" aria-labelledby="signals-title">
        <h3 id="signals-title">Observações e indicadores</h3>
        {latestIndicators.length === 0 && alerts.length === 0 ? (
          <p className="muted">Nenhum indicador ou alerta processado para esta propriedade ainda. Quando houver observações, elas aparecerão com fonte, data e método.</p>
        ) : null}
        {indicatorSeries.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Indicador</th><th>Último valor</th><th>Anterior</th><th>Variação</th><th>Leituras</th><th>Validação</th></tr></thead>
              <tbody>
                {indicatorSeries.map((series) => (
                  <tr key={series.code}>
                    <td>{series.code}</td>
                    <td className="mono">{formatNumber(series.latest.value)} {series.latest.unit}</td>
                    <td className="mono">{series.previous ? `${formatNumber(series.previous.value)} ${series.previous.unit}` : "Sem histórico"}</td>
                    <td className="mono">{series.delta === null ? "—" : `${series.delta > 0 ? "+" : ""}${formatNumber(series.delta)} ${series.latest.unit}`}</td>
                    <td className="mono">{series.count}</td>
                    <td>{validationLabel(series.latest.validation_status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {latestIndicators.length > 0 ? (
          <details className="drawing-filters-panel">
            <summary>Ver leituras recentes</summary>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Indicador</th><th>Valor</th><th>Método</th><th>Calculado em</th><th>Validação</th></tr></thead>
                <tbody>
                  {latestIndicators.map((ind) => (
                    <tr key={ind.id}>
                      <td>{ind.code}</td>
                      <td className="mono">{formatNumber(ind.value)} {ind.unit}</td>
                      <td>{ind.method ?? "Não informado"}</td>
                      <td className="mono">{formatDateTime(ind.computed_at)}</td>
                      <td>{validationLabel(ind.validation_status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ) : null}
        {alerts.length > 0 ? (
          <ul className="stack">
            {alerts.slice(0, 6).map((alert) => (
              <li key={alert.id} className="card">
                <strong>{alert.title}</strong>
                <p className="muted">{alert.description}</p>
                <p className="muted">Severidade: {alert.severity} · Estado: {alert.status} · Validação: {validationLabel(alert.validation_status)}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="card stack" aria-labelledby="evidence-title">
        <h3 id="evidence-title">Evidências e confiança</h3>
        <p className="muted">Rastreabilidade dos dados usados na análise. Itens sem confiança numérica aparecem como “Não informada”.</p>
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Tipo</th><th>Nome</th><th>Fonte</th><th>Data</th><th>Método</th><th>Confiança</th><th>Validação</th></tr></thead>
            <tbody>
              {evidenceRows.map((row, index) => (
                <tr key={`${row.kind}-${row.name}-${index}`}>
                  <td>{sourceKindLabel(row.kind)}</td>
                  <td>{row.name}</td>
                  <td className="mono">{row.source}</td>
                  <td className="mono">{row.date ? formatDateTime(row.date) : "Não informada"}</td>
                  <td>{row.method}</td>
                  <td className="mono">{confidenceLabel(row.confidence)}</td>
                  <td>{validationLabel(row.validation)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card stack report-document" aria-labelledby="report-title">
        <div className="page-header compact-header">
          <div>
            <p className="eyebrow">Relatório técnico</p>
            <h3 id="report-title">Análise completa da propriedade</h3>
            <p className="muted">Texto consolidado para leitura de campo, planejamento e acompanhamento. Gerado a partir dos dados cadastrados e das fontes disponíveis no sistema.</p>
          </div>
          <div className="action-row">
            <button className="button primary" type="button" onClick={() => window.print()}>Imprimir / salvar PDF</button>
            <button
              className="button"
              type="button"
              onClick={() => downloadPropertyGeojson(property.id, `propriedade-${slugifyFilename(property.name)}.geojson`)}
            >
              Baixar GeoJSON
            </button>
          </div>
        </div>

        <div className="report-prose">
          <p>
            A propriedade <strong>{property.name}</strong>{property.municipality || property.state ? <> está localizada em <strong>{[property.municipality, property.state].filter(Boolean).join(" / ")}</strong></> : " não possui município/UF informado no cadastro"}.
            O perímetro cadastrado possui área total de <strong className="mono">{formatNumber(property.area_ha)} hectares</strong> e perímetro de <strong className="mono">{formatNumber(property.perimeter_m)} metros</strong>,
            com geometria registrada por <strong>{property.geometry_source || "origem não informada"}</strong> e estado de validação <strong>{validationLabel(property.validation_status).toLowerCase()}</strong>.
            {property.activities?.length ? <> As atividades declaradas são: {property.activities.join(", ")}.</> : " Ainda não há atividades produtivas declaradas no cadastro."}
          </p>

          <p>
            No inventário territorial atual, a propriedade possui <strong className="mono">{elements.length}</strong> elemento(s) cadastrado(s), distribuídos em <strong className="mono">{byCategory.length}</strong> classe(s) de uso.
            {byCategory.length > 0 ? <> A composição observada é: {byCategory.map((item) => `${categoryLabel(item.category)} (${item.count})`).join(", ")}.</> : " Não há elementos internos cadastrados, o que limita a análise por áreas de uso como lavoura, piquete, cercas e recursos hídricos."}
            {elements.length > 0 ? " Cada elemento deve ser tratado como registro operacional sujeito a confirmação em campo, especialmente quando houver baixa confiança, origem automática ou validação pendente." : ""}
          </p>

          <p>
            Quanto ao terreno, a leitura atual está <strong>{terrain ? (terrain.status === "ok" ? "completa" : terrain.status === "partial" ? "parcial" : "indisponível") : "não carregada"}</strong>.
            {terrain?.topography ? <> Foram analisadas <strong className="mono">{terrain.topography.sample_count ?? terrain.topography.samples.length}</strong> amostras de elevação, com altitude variando de <strong className="mono">{formatNumber(terrain.topography.min_elevation_m)} m</strong> a <strong className="mono">{formatNumber(terrain.topography.max_elevation_m)} m</strong> (média de <strong className="mono">{formatNumber(terrain.topography.mean_elevation_m)} m</strong> e relevo de <strong className="mono">{formatNumber(terrain.topography.relief_m)} m</strong>).</> : " Não há amostras de topografia disponíveis para estimar variação altimétrica nesta leitura."}
            {terrain ? <> A camada de vegetação possui <strong className="mono">{vegCount}</strong> feição(ões) e a camada de água possui <strong className="mono">{waterCount}</strong> feição(ões).</> : ""}
            {terrain?.sources?.length ? <> As fontes consultadas foram: {sourceSummary(terrain)}.</> : " Não há fontes de terreno registradas."}
          </p>

          <p>
            Em relação a sinais de monitoramento, {latestIndicators.length > 0 ? <>há <strong className="mono">{latestIndicators.length}</strong> indicador(es) recente(s) registrado(s)</> : "não há indicadores recentes registrados"}{alerts.length > 0 ? <> e <strong className="mono">{alerts.length}</strong> alerta(s) associado(s) à propriedade</> : " e não há alertas registrados"}.
            {latestIndicators.length > 0 ? <> Os indicadores mais recentes incluem: {latestIndicators.slice(0,4).map((ind) => `${ind.code} = ${formatNumber(ind.value)} ${ind.unit}`).join("; ")}.</> : " Quando índices como NDVI/NDWI ou séries climáticas forem processados, eles devem aparecer com data, método e estado de validação."}
            {alerts.length > 0 ? <> Os alertas devem ser interpretados como observações de atenção, não como conclusão definitiva.</> : ""}
          </p>

          <p>
            Síntese técnica: {elements.length === 0 ? "o próximo passo prioritário é cadastrar os elementos internos (lavouras, piquetes, cercas, água e benfeitorias) para permitir análise operacional por área." : "a propriedade já possui base geográfica útil para planejamento, mas a qualidade da decisão depende da validação dos elementos pendentes e da atualização das observações de campo."}
            {" "}Atualmente existem <strong className="mono">{pendingElements}</strong> elemento(s) pendentes de validação e <strong className="mono">{simulatedElements}</strong> registro(s) marcado(s) como simulados.
            Recomenda-se confirmar limites, nomes e categorias das áreas; revisar elementos com validação pendente; registrar fontes de água e acessos; e usar os sinais ambientais apenas como apoio à vistoria.
          </p>
        </div>

        <div className="report-block">
          <h4>Dados de referência</h4>
          <dl className="detail-list">
            <div><dt>Município/UF</dt><dd>{[property.municipality, property.state].filter(Boolean).join(" / ") || "Não informado"}</dd></div>
            <div><dt>Área</dt><dd className="mono">{formatNumber(property.area_ha)} ha</dd></div>
            <div><dt>Perímetro</dt><dd className="mono">{formatNumber(property.perimeter_m)} m</dd></div>
            <div><dt>Origem da geometria</dt><dd>{property.geometry_source || "Não informada"}</dd></div>
            <div><dt>Validação</dt><dd>{validationLabel(property.validation_status)}</dd></div>
            <div><dt>Gerado em</dt><dd className="mono">{new Date().toLocaleString("pt-BR")}</dd></div>
          </dl>
        </div>

        <div className="report-block">
          <h4>Limitações e responsabilidade técnica</h4>
          <ul className="report-notes">
            <li>Este relatório é apoio ao planejamento rural e não substitui vistoria em campo, laudo técnico, CAR, certificação fundiária ou regularização ambiental.</li>
            <li>Indicadores, alertas e inferências não representam diagnóstico agronômico, estimativa de produtividade ou prescrição automática.</li>
            {terrain?.limitations?.length ? terrain.limitations.map((item, i) => <li key={i}>{item}</li>) : <li>Sem limitações de terreno registradas nesta leitura.</li>}
            {property.inferences?.length ? <li>Existem {property.inferences.length} inferência(s) registradas pela API; elas exigem validação humana.</li> : <li>Sem inferências automáticas registradas.</li>}
          </ul>
        </div>
      </section>
    </div>
  );
}
