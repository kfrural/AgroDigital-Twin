import { limits, sources } from "@/components/landing/landingContent";

export default function LandingDataLimits() {
  return (
    <section className="landing-section" id="dados" aria-labelledby="data-title">
      <div className="section-head">
        <p className="eyebrow">Dados e limites</p>
        <h2 id="data-title">O que entra no mapa, e o que não entra</h2>
        <p>
          A plataforma combina cadastro do usuário e bases públicas. A parte importante é
          saber de onde cada camada veio e o que ela consegue afirmar.
        </p>
      </div>
      <div className="data-grid">
        <div className="data-panel">
          <h3>Fontes usadas</h3>
          <dl className="data-list">
            {sources.map(([name, desc]) => (
              <div className="data-list-row" key={name}>
                <dt className="data-name">{name}</dt>
                <dd className="data-desc">{desc}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="limits-panel">
          <h3>Limites importantes</h3>
          <ul>
            {limits.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
