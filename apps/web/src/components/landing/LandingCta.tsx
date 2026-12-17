import { Link } from "react-router-dom";

export default function LandingCta() {
  return (
    <section className="landing-cta-band" aria-labelledby="cta-title">
      <div>
        <p className="eyebrow">Começo</p>
        <h2 id="cta-title">Comece pelo perímetro.</h2>
        <p>Deixe seu contato para saber quando o acesso estiver disponível.</p>
      </div>
      <Link className="button primary" to="/pre-registro">Pré registro</Link>
    </section>
  );
}
