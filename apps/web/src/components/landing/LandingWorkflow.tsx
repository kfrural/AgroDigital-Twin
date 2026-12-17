import { steps } from "@/components/landing/landingContent";

export default function LandingWorkflow() {
  return (
    <section className="landing-section" id="como-funciona" aria-labelledby="workflow-title">
      <div className="section-head">
        <p className="eyebrow">Como funciona</p>
        <h2 id="workflow-title">Quatro passos, sem pular o básico</h2>
        <p>
          O cadastro não tenta adivinhar a propriedade. Ele organiza o que foi informado
          e o que veio de fonte pública.
        </p>
      </div>
      <ol className="workflow-list">
        {steps.map((step) => (
          <li className="workflow-item" key={step.number}>
            <span className="workflow-number">{step.number}</span>
            <div>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
