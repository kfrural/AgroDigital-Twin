import { useEffect, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { ApiError, apiPost } from "@/lib/api";

export type GeoImportDialogProps = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
};

const GEOJSON_TYPES = new Set([
  "FeatureCollection",
  "Feature",
  "Polygon",
  "MultiPolygon",
]);

function suggestedName(file: File, parsed: Record<string, unknown> | null): string {
  if (parsed?.type === "FeatureCollection") {
    const features = parsed.features;
    if (Array.isArray(features) && features.length > 0) {
      const first = features[0] as { properties?: { name?: unknown } };
      if (typeof first?.properties?.name === "string" && first.properties.name.trim()) {
        return first.properties.name.trim();
      }
    }
  }
  if (parsed?.type === "Feature") {
    const properties = parsed.properties as { name?: unknown } | undefined;
    if (typeof properties?.name === "string" && properties.name.trim()) {
      return properties.name.trim();
    }
  }
  return file.name.replace(/\.(geojson|json|kml)$/i, "");
}

export default function GeoImportDialog({
  isOpen,
  onClose,
  onSuccess,
}: GeoImportDialogProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [geojson, setGeojson] = useState<Record<string, unknown> | null>(null);
  const [kml, setKml] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFileName(null);
    setGeojson(null);
    setKml(null);
    setName("");
    setError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setGeojson(null);
    setKml(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? "");
      const isKml = /\.kml$/i.test(file.name) || content.trimStart().startsWith("<");
      if (isKml) {
        setKml(content);
        setName(suggestedName(file, null));
        return;
      }
      try {
        const parsed = JSON.parse(content) as Record<string, unknown>;
        if (!parsed || typeof parsed !== "object" || !GEOJSON_TYPES.has(String(parsed.type))) {
          setError("Estrutura GeoJSON não suportada. Use FeatureCollection, Feature, Polygon ou MultiPolygon.");
          return;
        }
        setGeojson(parsed);
        setName(suggestedName(file, parsed));
      } catch {
        setError("Arquivo GeoJSON inválido.");
      }
    };
    reader.onerror = () => setError("Não foi possível ler o arquivo selecionado.");
    reader.readAsText(file);
  };

  const handleSubmit = async () => {
    if ((!geojson && !kml) || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await apiPost("/properties/import", {
        ...(geojson ? { geojson } : { kml, geometry_source: "kml_import" }),
        ...(name.trim() ? { name: name.trim() } : {}),
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erro de conexão ao importar");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDialogKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") onClose();
  };

  const canSubmit = Boolean((geojson || kml) && !isSubmitting);

  return (
    <div
      className="dialog-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="dialog-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="geo-import-dialog-title"
        onKeyDown={handleDialogKeyDown}
      >
        <div className="dialog-header">
          <h2 id="geo-import-dialog-title">Importar GeoJSON/KML</h2>
          <button
            className="dialog-close"
            type="button"
            onClick={onClose}
            aria-label="Fechar"
          >
            ×
          </button>
        </div>
        <div className="dialog-body stack">
          <p className="muted" id="geo-import-dialog-description">
            Selecione um arquivo GeoJSON (.geojson, .json) ou KML (.kml) com o perímetro da
            propriedade. Geometrias são validadas antes de serem salvas.
          </p>
          <label className="field">
            <span>Arquivo</span>
            <input
              type="file"
              id="geo-import-file"
              accept=".geojson,.json,.kml"
              onChange={handleFileChange}
              disabled={isSubmitting}
              aria-describedby="geo-import-dialog-description"
            />
          </label>
          {fileName && (
            <p className="muted" aria-live="polite">
              Arquivo selecionado: {fileName}
            </p>
          )}
          {(geojson || kml) && (
            <label className="field">
              <span>Nome da propriedade</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={160}
                disabled={isSubmitting}
              />
            </label>
          )}
          {error && (
            <p className="status error" role="alert">
              {error}
            </p>
          )}
          {geojson && (
            <details className="preview-section">
              <summary>Visualizar GeoJSON</summary>
              <pre className="preview-code">{JSON.stringify(geojson, null, 2)}</pre>
            </details>
          )}
          <div className="dialog-actions action-row">
            <button
              className="button secondary"
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              className="button primary"
              type="button"
              onClick={handleSubmit}
              disabled={!canSubmit}
            >
              {isSubmitting ? "Importando..." : "Importar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
