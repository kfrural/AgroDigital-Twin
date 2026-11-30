const steps = [
  {
    label: "Delimitação",
    state: "nesta fase",
    phrase: "Desenhe o perímetro e veja área e perímetro calculados."
  },
  {
    label: "Interpretação",
    state: "planejado",
    phrase: "Reconhecer referências e elementos a partir de bases e imagens."
  },
  {
    label: "Validação",
    state: "nesta fase",
    phrase: "Registre e confirme casa, lago, lavoura e curral."
  },
  {
    label: "Enriquecimento",
    state: "planejado",
    phrase: "Acrescentar dados de referência com origem e data."
  },
  {
    label: "Monitoramento",
    state: "planejado",
    phrase: "Acompanhar séries temporais e indicadores observados."
  },
  {
    label: "Análise",
    state: "planejado",
    phrase: "Comparar mudanças e pontos de atenção no território."
  },
  {
    label: "Apoio à decisão",
    state: "nesta fase",
    phrase: "Veja sugestões rastreáveis para verificar em campo."
  }
];

export default function ProcessTrail() {
  const accessibleName = `Ciclo previsto: ${steps
    .map((step) => `${step.label} ${step.state}`)
    .join("; ")}`;

  return (
    <ol className="process-trail" aria-label={accessibleName}>
      {steps.map((step) => (
        <li className="process-trail__step" key={step.label}>
          <span className="process-trail__dot" aria-hidden="true" />
          <span className="process-trail__label">{step.label}</span>
          <span className="process-trail__phrase">{step.phrase}</span>
          <span className="process-trail__state">{step.state}</span>
        </li>
      ))}
    </ol>
  );
}
