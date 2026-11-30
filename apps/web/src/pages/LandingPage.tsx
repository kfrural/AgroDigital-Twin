import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import ProcessTrail from "@/components/ProcessTrail";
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

export default function LandingPage() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash === "#como-funciona") {
      document.getElementById("como-funciona")?.scrollIntoView();
    }
  }, [hash]);

  return (
    <main className="landing-page">
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-copy">
          <p className="landing-kicker">Do terreno à folha de acompanhamento</p>
          <h1 id="landing-title">Sua propriedade, organizada em uma folha.</h1>
          <p className="landing-lead">
            Reúna o perímetro, os elementos internos e as observações da sua
            propriedade em uma folha privada de acompanhamento.
          </p>
          <div className="landing-actions">
            <Link className="button primary landing-cta" to="/cadastro">
              Criar minha conta
            </Link>
            <Link className="button secondary" to="/login">
              Entrar
            </Link>
          </div>
        </div>
        <SurveySheet />
      </section>

      <section className="landing-flow" id="como-funciona" aria-labelledby="landing-flow-title">
        <h2 id="landing-flow-title">Como funciona</h2>
        <p className="landing-section-lead">
          O ciclo previsto pela proposta começa no desenho do perímetro e termina
          em sugestões que você verifica em campo.
        </p>
        <ProcessTrail />
      </section>

      <section className="landing-inventory" aria-labelledby="landing-inventory-title">
        <h2 id="landing-inventory-title">O que fica na folha</h2>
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

      <section className="landing-observation" aria-labelledby="landing-observation-title">
        <h2 id="landing-observation-title">O que é observação</h2>
        <p>
          Observações de NDVI, NDWI e clima vêm com origem, data e método e não
          substituem diagnóstico. Cada sugestão precisa ser conferida antes de
          virar uma decisão.
        </p>
        <p className="landing-notice">
          A plataforma não substitui documentos oficiais nem laudos técnicos.
        </p>
      </section>
    </main>
  );
}
