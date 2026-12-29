import { useState } from "react";
import { useCreateDemoProperty } from "@/hooks/useProperty";
import { ApiError } from "@/lib/api";

export default function DemoDataLoader({
  onSuccess
}: {
  onSuccess?: () => void;
}) {
  const createDemo = useCreateDemoProperty();
  const [error, setError] = useState<string | null>(null);

  const handleLoad = async () => {
    setError(null);
    try {
      await createDemo.mutateAsync();
      onSuccess?.();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível carregar a propriedade demo."
      );
    }
  };

  return (
    <div className="demo-loader">
      <button
        className="button secondary"
        type="button"
        disabled={createDemo.isPending}
        aria-label="Carregar propriedade demo com dados simulados"
        onClick={() => void handleLoad()}
      >
        {createDemo.isPending ? "Carregando demo..." : "Carregar demo (simulado)"}
      </button>
      {error ? <p className="status error" role="alert">{error}</p> : null}
    </div>
  );
}
