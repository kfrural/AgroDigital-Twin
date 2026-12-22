import { useState } from "react";
import { useCropModelInfo, useCropPrediction } from "@/hooks/useObservability";

const numberFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0
});

export default function CropPredictionPanel({
  propertyId
}: {
  propertyId: string | undefined;
}) {
  const [requested, setRequested] = useState(false);
  const model = useCropModelInfo(propertyId);
  const prediction = useCropPrediction(propertyId, requested && model.data?.available === true);

  return (
    <div className="crop-panel">
      <p className="eyebrow">Estimativa estatística · histórico validado</p>
      <h3>Previsão de safra por talhão</h3>
      {model.isLoading ? (
        <p className="muted">Verificando modelo disponível...</p>
      ) : model.error || !model.data ? (
        <p className="muted" role="status">
          Não foi possível consultar o estado do modelo.
        </p>
      ) : !model.data.available ? (
        <div className="crop-panel__empty">
          <p>
            Ainda não há modelo treinado com histórico de colheita validado. Nenhum
            número de produtividade é exibido para não inventar estimativas.
          </p>
          <p className="muted">
            Para habilitar: registrar indicadores YIELD por talhão com origem,
            método e data, validar os registros e treinar o modelo de Gradient
            Boosting com conjunto de validação independente.
          </p>
        </div>
      ) : (
        <>
          <p className="observability__meta">
            Modelo {model.data.version} · resíduo de validação{" "}
            {model.data.residual_std != null
              ? numberFormatter.format(model.data.residual_std)
              : "—"}{" "}
            kg/ha · origem: {model.data.data_origin ?? "histórico validado"}
          </p>
          <button
            type="button"
            className="button"
            disabled={prediction.isFetching}
            onClick={() => setRequested(true)}
          >
            {prediction.isFetching ? "Calculando..." : "Calcular estimativa"}
          </button>
          {prediction.error ? (
            <p className="status error" role="alert">
              Não foi possível calcular a estimativa para esta propriedade.
            </p>
          ) : null}
          {prediction.data ? (
            prediction.data.length === 0 ? (
              <p className="muted">
                Nenhum talhão cadastrado para estimativa nesta propriedade.
              </p>
            ) : (
              <ul className="observability__list">
                {prediction.data.map((item) => (
                  <li key={item.element_id}>
                    <strong>
                      {numberFormatter.format(item.predicted_yield_kg_ha)} kg/ha
                    </strong>
                    <p className="observability__meta">
                      Intervalo:{" "}
                      {numberFormatter.format(item.yield_confidence_interval[0] ?? 0)}
                      {" – "}
                      {numberFormatter.format(item.yield_confidence_interval[1] ?? 0)}{" "}
                      kg/ha · resíduo {numberFormatter.format(item.residual_std)} kg/ha
                    </p>
                    <p className="muted">{item.explanation}</p>
                    <p className="muted observability__disclaimer">
                      {item.disclaimer}
                    </p>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </>
      )}
      {model.data ? (
        <ul className="crop-panel__limits">
          {model.data.limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
