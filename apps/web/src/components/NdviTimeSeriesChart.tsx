import { useMemo, useState } from "react";
import { useNdviTimeSeries } from "@/hooks/useObservability";
import type { NdviTimeSeriesPoint } from "@/types/api";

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

function validPoints(points: NdviTimeSeriesPoint[] | undefined): NdviTimeSeriesPoint[] {
  return (points ?? []).filter(
    (point) => point.value !== null && point.value !== undefined
  );
}

function buildPath(
  coords: { x: number; y: number }[]
): string {
  return coords
    .map((coord, index) => `${index === 0 ? "M" : "L"}${coord.x.toFixed(1)},${coord.y.toFixed(1)}`)
    .join(" ");
}

export default function NdviTimeSeriesChart({
  propertyId,
  days = 90
}: {
  propertyId: string | undefined;
  days?: number;
}) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showNdwi, setShowNdwi] = useState(false);
  const [zoomCount, setZoomCount] = useState<number | null>(null);
  const { data, isLoading, error } = useNdviTimeSeries(propertyId, days, {
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    includeNdwi: showNdwi
  });

  const ndviPoints = useMemo(() => validPoints(data?.data_points), [data?.data_points]);
  const ndwiPoints = useMemo(() => validPoints(data?.ndwi_points), [data?.ndwi_points]);
  const points = zoomCount === null ? ndviPoints : ndviPoints.slice(-zoomCount);
  const ndwiByDate = useMemo(
    () => new Map(ndwiPoints.map((point) => [point.date.slice(0, 10), point])),
    [ndwiPoints]
  );
  const visibleNdwi = points
    .map((point) => ndwiByDate.get(point.date.slice(0, 10)))
    .filter((point): point is NdviTimeSeriesPoint => Boolean(point && point.value !== null));

  if (isLoading) {
    return <p className="muted">Carregando série de NDVI observado...</p>;
  }
  if (error || !data) {
    return <p className="muted">Série NDVI indisponível para este período.</p>;
  }
  if (points.length === 0) {
    return (
      <div className="ndvi-chart">
        <div className="ndvi-chart__controls">
          <label className="ndvi-chart__field">
            <span>Data inicial</span>
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </label>
          <label className="ndvi-chart__field">
            <span>Data final</span>
            <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </label>
        </div>
        <p className="muted">
          Nenhuma observação de NDVI no período selecionado. A série é alimentada
          por indicadores calculados e validados, sem valores inventados.
        </p>
      </div>
    );
  }

  const width = 640;
  const height = 180;
  const padX = 36;
  const padY = 20;
  const allValues = [
    ...points.map((point) => Number(point.value)),
    ...(showNdwi ? visibleNdwi.map((point) => Number(point.value)) : [])
  ];
  const min = Math.max(-1, Math.min(...allValues) - 0.05);
  const max = Math.min(1, Math.max(...allValues) + 0.05);
  const span = Math.max(0.01, max - min);
  const dates = points.map((point) => point.date.slice(0, 10));
  const uniqueDates = Array.from(new Set(dates));
  const stepX = uniqueDates.length > 1 ? (width - padX * 2) / (uniqueDates.length - 1) : 0;
  const dateIndex = new Map(uniqueDates.map((date, index) => [date, index]));
  const xFor = (date: string) => padX + (dateIndex.get(date.slice(0, 10)) ?? 0) * stepX;
  const yFor = (value: number) => padY + (1 - (value - min) / span) * (height - padY * 2);
  const coords = points.map((point) => ({
    x: xFor(point.date),
    y: yFor(Number(point.value)),
    value: Number(point.value),
    date: point.date
  }));
  const ndwiCoords = visibleNdwi.map((point) => ({
    x: xFor(point.date),
    y: yFor(Number(point.value)),
    value: Number(point.value),
    date: point.date
  }));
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
      <div className="ndvi-chart__controls">
        <label className="ndvi-chart__field">
          <span>Data inicial</span>
          <input type="date" aria-label="Data inicial" value={startDate} onChange={(event) => {
            setStartDate(event.target.value);
            setZoomCount(null);
          }} />
        </label>
        <label className="ndvi-chart__field">
          <span>Data final</span>
          <input type="date" aria-label="Data final" value={endDate} onChange={(event) => {
            setEndDate(event.target.value);
            setZoomCount(null);
          }} />
        </label>
        <label className="ndvi-chart__field ndvi-chart__field--zoom">
          <span>Zoom ({points.length} de {ndviPoints.length} pontos)</span>
          <input
            type="range"
            aria-label="Zoom da série"
            min={Math.min(2, ndviPoints.length)}
            max={ndviPoints.length}
            value={zoomCount ?? ndviPoints.length}
            onChange={(event) => setZoomCount(Number(event.target.value))}
          />
        </label>
        <label className="ndvi-chart__checkbox">
          <input
            type="checkbox"
            aria-label="Mostrar NDWI"
            checked={showNdwi}
            onChange={(event) => setShowNdwi(event.target.checked)}
          />
          <span>Mostrar NDWI</span>
        </label>
        {(startDate || endDate || zoomCount !== null || showNdwi) && (
          <button
            type="button"
            className="button ghost"
            onClick={() => {
              setStartDate("");
              setEndDate("");
              setZoomCount(null);
              setShowNdwi(false);
            }}
          >
            Redefinir
          </button>
        )}
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Gráfico de NDVI com ${points.length} observações entre ${formatDate(first.date)} e ${formatDate(last.date)}, último valor ${ndviFormatter.format(last.value)}${showNdwi ? ` e ${ndwiCoords.length} observações de NDWI` : ""}`}
        className="ndvi-chart__svg"
      >
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} className="ndvi-chart__axis" />
        <line x1={padX} y1={padY} x2={padX} y2={height - padY} className="ndvi-chart__axis" />
        <path d={buildPath(coords)} className="ndvi-chart__line" fill="none" />
        {showNdwi && ndwiCoords.length > 0 && (
          <path d={buildPath(ndwiCoords)} className="ndvi-chart__line ndvi-chart__line--ndwi" fill="none" />
        )}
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
            {showNdwi && <th scope="col">NDWI</th>}
            <th scope="col">Nuvem</th>
          </tr>
        </thead>
        <tbody>
          {points.slice(-6).reverse().map((point) => (
            <tr key={point.date}>
              <td>{formatDate(point.date)}</td>
              <td>{ndviFormatter.format(Number(point.value))}</td>
              {showNdwi && (
                <td>
                  {ndwiByDate.get(point.date.slice(0, 10))?.value != null
                    ? ndviFormatter.format(Number(ndwiByDate.get(point.date.slice(0, 10))?.value))
                    : "—"}
                </td>
              )}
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
        Método: {data.method}. Qualidade: {data.data_quality}. NDVI
        {showNdwi ? " e NDWI" : ""} é indicador de observação da vegetação
        {showNdwi ? " e da água" : ""}; não constitui diagnóstico agronômico nem
        afirmação de produtividade.
      </p>
    </div>
  );
}
