const steps = [
  {
    label: "Delimitação",
    state: "nesta fase",
    lines: ["Desenhe o perímetro e veja", "área e perímetro calculados."],
    x: 20
  },
  {
    label: "Interpretação",
    state: "planejado",
    lines: ["Reconhecer referências e", "elementos a partir de bases e imagens."],
    x: 180
  },
  {
    label: "Validação",
    state: "nesta fase",
    lines: ["Registre e confirme casa,", "lago, lavoura e curral."],
    x: 340
  },
  {
    label: "Enriquecimento",
    state: "planejado",
    lines: ["Acrescentar dados de", "referência com origem e data."],
    x: 500
  },
  {
    label: "Monitoramento",
    state: "planejado",
    lines: ["Acompanhar séries temporais", "e indicadores observados."],
    x: 660
  },
  {
    label: "Análise",
    state: "planejado",
    lines: ["Comparar mudanças e pontos", "de atenção no território."],
    x: 820
  },
  {
    label: "Apoio à decisão",
    state: "nesta fase",
    lines: ["Veja sugestões rastreáveis", "para verificar em campo."],
    x: 980
  }
];

export default function ProcessTrail() {
  return (
    <svg
      className="process-trail"
      viewBox="0 0 1120 220"
      role="img"
      aria-label="Ciclo previsto: delimitação, interpretação, validação, enriquecimento, monitoramento, análise e apoio à decisão"
    >
      <title>
        Ciclo previsto: delimitação, interpretação, validação, enriquecimento,
        monitoramento, análise e apoio à decisão
      </title>
      <path className="process-trail__path" d="M45 74H1085" />
      {steps.map((step) => (
        <g className="process-trail__step" key={step.label}>
          <circle className="process-trail__dot" cx={step.x + 26} cy="74" r="9" />
          <text className="process-trail__label" x={step.x} y="122">
            {step.label}
          </text>
          <text className="process-trail__phrase" x={step.x} y="146">
            <tspan x={step.x} dy="0">
              {step.lines[0]}
            </tspan>
            <tspan x={step.x} dy="14">
              {step.lines[1]}
            </tspan>
          </text>
          <text className="process-trail__state" x={step.x} y="192">
            {step.state}
          </text>
        </g>
      ))}
    </svg>
  );
}
