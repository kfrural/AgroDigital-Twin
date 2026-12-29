import { useState } from "react";
import { slugifyFilename } from "@/lib/formatters";
import { downloadReport, type ReportFormat } from "@/lib/downloadReport";

export type ReportGeneratorProps = {
  propertyId: string;
  propertyName: string;
  disabled?: boolean;
};

export default function ReportGenerator({
  propertyId,
  propertyName,
  disabled = false
}: ReportGeneratorProps) {
  const [format, setFormat] = useState<ReportFormat>("html");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (disabled || isGenerating) {
      return;
    }
    setError(null);
    setIsGenerating(true);
    try {
      await downloadReport(
        propertyId,
        format,
        `relatorio-${slugifyFilename(propertyName)}.${format}`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível gerar o relatório."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="report-generator stack">
      <div className="action-row">
        <label className="report-generator__field">
          <span>Formato</span>
          <select
            aria-label="Formato do relatório"
            value={format}
            onChange={(event) => setFormat(event.target.value as ReportFormat)}
          >
            <option value="html">HTML (imprimível / PDF)</option>
            <option value="geojson">GeoJSON</option>
          </select>
        </label>
        <button
          className="button secondary"
          type="button"
          disabled={disabled || isGenerating}
          onClick={() => void handleGenerate()}
        >
          {isGenerating ? "Gerando..." : "Gerar relatório"}
        </button>
      </div>
      <p className="muted">
        O relatório inclui origem, data, método, validação e limitações. Para PDF,
        abra o HTML gerado e escolha Imprimir &gt; Salvar como PDF.
      </p>
      {error ? <p className="status error" role="alert">{error}</p> : null}
    </div>
  );
}
