import { Link } from "react-router-dom";
import SurveySheet from "@/components/SurveySheet";

const observedElements = [
  {
    label: "Casa",
    description: "Ponto de referência para acesso e manutenção."
  },
  {
    label: "Lago",
    description: "Espelho de água acompanhado ao longo das visitas."
  },
  {
    label: "Lavoura",
    description: "Área demarcada com perímetro calculado pela API."
  },
  {
    label: "Curral",
    description: "Estrutura registrada dentro do perímetro informado."
  }
];

const flowSteps = [
  {
    title: "Desenhe o perímetro",
    description: "Marque os vértices no mapa e salve a geometria da propriedade."
  },
  {
    title: "Registre os elementos",
    description: "Abra casa, lago, lavoura e curral em telas separadas."
  },
  {
    title: "Leia as observações",
    description: "Acompanhe indicadores e alertas com origem e validação."
  }
];

export default function LandingPage() {
  return (
    <main className="landing-page">
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-copy">
          <p className="landing-kicker">Levantamento digital da propriedade</p>
          <h1 id="landing-title">Seu terreno, lido no detalhe.</h1>
          <p className="landing-lead">
            Reúna o perímetro, os elementos internos e as observações da sua
            propriedade em uma única folha de acompanhamento.
          </p>
          <Link className="button primary landing-cta" to="/login">
            Abrir meu terreno
          </Link>
        </div>
        <SurveySheet />
      </section>

      <section className="landing-inventory" aria-labelledby="landing-inventory-title">
        <h2 id="landing-inventory-title">O que fica registrado</h2>
        <ul className="landing-rows">
          {observedElements.map((item) => (
            <li className="landing-row" key={item.label}>
              <span className="landing-row__label">{item.label}</span>
              <span className="landing-row__description">{item.description}</span>
              <span className="landing-row__mark" aria-hidden="true" />
            </li>
          ))}
        </ul>
      </section>

      <section className="landing-flow" aria-labelledby="landing-flow-title">
        <h2 id="landing-flow-title">Como o acompanhamento acontece</h2>
        <ol className="landing-steps">
          {flowSteps.map((step, index) => (
            <li className="landing-step" key={step.title}>
              <span className="landing-step__index mono" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <h3>{step.title}</h3>
                <p className="muted">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <p className="landing-notice">
        Observações apoiam decisões; não substituem diagnóstico.
      </p>
    </main>
  );
}
