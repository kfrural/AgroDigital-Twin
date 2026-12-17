import { Link } from "react-router-dom";

export default function LandingCta() {
  return (
    <section className="landing-cta-band" aria-labelledby="cta-title">
      <div>
        <p className="eyebrow">Começo</p>
        <h2 id="cta-title">Comece pelo perímetro.</h2>
        <p>Crie a conta, desenhe a área e vá colocando os elementos aos poucos.</p>
      </div>
      <Link className="button primary" to="/cadastro">Criar conta</Link>
    </section>
  );
}
