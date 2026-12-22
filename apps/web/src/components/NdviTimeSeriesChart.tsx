import { useNdviTimeSeries } from "@/hooks/useObservability";

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short"
});

const ndviFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3
});

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

export default function NdviTimeSeriesChart({
  propertyId,
  days = 90
}: {
  propertyId: string | undefined;
  days?: number;
}) {
  const { data, isLoading, error } = useNdviTimeSeries(propertyId, days);
  const points = (data?.data_points ?? []).filter(
    (point) => point.value !== null && point.value !== undefined
  );

  if (isLoading) {
    return <p className="muted">Carregando série de NDVI observado...</p>;
  }
  if (error || !data) {
    return <p className="muted">Série NDVI indisponível para este período.</p>;
  }
  if (points.length === 0) {
    return (
      <p className="muted">
        Nenhuma observação de NDVI no período selecionado. A série é alimentada
        por indicadores calculados e validados, sem valores inventados.
      </p>
    );
  }

  const width = 640;
  const height = 180;
  const padX = 36;
  const padY = 20;
  const values = points.map((point) => Number(point.value));
  const min = Math.max(0, Math.min(...values) - 0.05);
  const max = Math.min(1, Math.max(...values) + 0.05);
  const span = Math.max(0.01, max - min);
  const stepX = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;
  const coords = points.map((point, index) => ({
    x: padX + index * stepX,
    y: padY + (1 - (Number(point.value) - min) / span) * (height - padY * 2),
    value: Number(point.value),
    date: point.date
  }));
  const path = coords
    .map((coord, index) => `${index === 0 ? "M" : "L"}${coord.x.toFixed(1)},${coord.y.toFixed(1)}`)
    .join(" ");
  const first = coords[0];
  const last = coords[coords.length - 1];
  const variation = last.value - first.value;

  return (
    <div className="ndvi-chart">
      <div className="ndvi-chart__head">
        <div>
          <p className="eyebrow">Série temporal · observação</p>
          <h3>NDVI por data</h3>
        </div>
        <div className="ndvi-chart__summary">
          <strong>{ndviFormatter.format(last.value)}</strong>
          <span className="muted">
            {variation >= 0 ? "+" : ""}
            {ndviFormatter.format(variation)} no período
          </span>
        </div>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Gráfico de NDVI com ${points.length} observações entre ${formatDate(first.date)} e ${formatDate(last.date)}, último valor ${ndviFormatter.format(last.value)}`}
        className="ndvi-chart__svg"
      >
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} className="ndvi-chart__axis" />
        <line x1={padX} y1={padY} x2={padX} y2={height - padY} className="ndvi-chart__axis" />
        <path d={path} className="ndvi-chart__line" fill="none" />
        {coords.map((coord) => (
          <circle key={coord.date} cx={coord.x} cy={coord.y} r={3} className="ndvi-chart__dot" />
        ))}
        <text x={padX} y={height - 4} className="ndvi-chart__label">
          {formatDate(first.date)}
        </text>
        <text x={width - padX} y={height - 4} textAnchor="end" className="ndvi-chart__label">
          {formatDate(last.date)}
        </text>
        <text x={4} y={padY + 4} className="ndvi-chart__label">
          {max.toFixed(2)}
        </text>
        <text x={4} y={height - padY} className="ndvi-chart__label">
          {min.toFixed(2)}
        </text>
      </svg>
      <table className="ndvi-chart__table">
        <caption className="sr-only">Observações de NDVI por data</caption>
        <thead>
          <tr>
            <th scope="col">Data</th>
            <th scope="col">NDVI</th>
            <th scope="col">Nuvem</th>
          </tr>
        </thead>
        <tbody>
          {points.slice(-6).reverse().map((point) => (
            <tr key={point.date}>
              <td>{formatDate(point.date)}</td>
              <td>{ndviFormatter.format(Number(point.value))}</td>
              <td>
                {point.cloud_cover_percent != null
                  ? `${point.cloud_cover_percent}%`
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted ndvi-chart__note">
        Método: {data.method}. Qualidade: {data.data_quality}. NDVI é indicador
        de observação da vegetação; não constitui diagnóstico agronômico nem
        afirmação de produtividade.
      </p>
    </div>
  );
}
