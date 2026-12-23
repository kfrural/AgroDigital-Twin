import type { SpectralIndexOutput } from "@/types/api";
import { formatNumber } from "@/lib/formatters";

type SpectralIndicesProps = {
  indices: SpectralIndexOutput[];
};

function indexLabel(code: string): string {
  const labels: Record<string, string> = {
    NDVI: "Índice de vegetação (NDVI)",
    NDWI: "Índice de água (NDWI)"
  };
  return labels[code] ?? code;
}

function indexDescription(code: string): string {
  const descriptions: Record<string, string> = {
    NDVI:
      "Indica a presença e o vigor da vegetação. Valores próximos de 1 sugerem vegetação densa e saudável.",
    NDWI:
      "Indica a presença de água. Valores próximos de 1 sugerem corpos d'água ou solo muito úmido."
  };
  return descriptions[code] ?? "";
}

export default function SpectralIndices({ indices }: SpectralIndicesProps) {
  const spectral = indices.filter(
    (i) => i.code === "NDVI" || i.code === "NDWI"
  );

  if (spectral.length === 0) {
    return null;
  }

  return (
    <section className="card stack spectral-indices" aria-labelledby="spectral-title">
      <div>
        <p className="eyebrow">Índices espectrais</p>
        <h2 id="spectral-title">Observação por satélite</h2>
        <p className="muted">
          NDVI e NDWI são indicadores de observação extraídos de imagens de satélite.
          Apoiam a decisão e não substituem vistoria técnica em campo.
        </p>
      </div>

      <div className="spectral-grid">
        {spectral.map((index) => (
          <div
            key={index.code}
            className="spectral-card stack"
          >
            <div className="spectral-header">
              <span className="spectral-code">{index.code}</span>
              <span className="spectral-value">
                {index.value === null ? "—" : formatNumber(index.value)}
              </span>
            </div>
            <p className="spectral-label">{indexLabel(index.code)}</p>
            <p className="spectral-description">{indexDescription(index.code)}</p>
            <dl className="spectral-meta">
              <div>
                <dt>Método</dt>
                <dd className="mono">{index.method ?? "Não informado"}</dd>
              </div>
              <div>
                <dt>Pixels válidos</dt>
                <dd className="mono">{index.valid_pixel_count}</dd>
              </div>
              <div>
                <dt>Total de pixels</dt>
                <dd className="mono">{index.pixel_count}</dd>
              </div>
              <div>
                <dt>Calculado em</dt>
                <dd className="mono">{index.computed_at ?? "Não informado"}</dd>
              </div>
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}
