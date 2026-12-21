import { Link } from "react-router-dom";

export default function LandingCta() {
  return (
    <section className="landing-cta-band" aria-labelledby="cta-title">
      <div>
        <p className="eyebrow">Começo</p>
        <h2 id="cta-title">Sua fazenda organizada no mapa.</h2>
        <p>
          Veja como cada módulo funciona na prática ou deixe seu contato para receber o acesso
          quando o AgroDigital Twin estiver disponível.
        </p>
      </div>
      <div className="hero-actions">
        <Link className="button primary" to="/pre-registro">Quero acesso antecipado</Link>
        <Link className="button secondary" to="/sistema">Ver o sistema por dentro</Link>
      </div>
    </section>
  );
}
