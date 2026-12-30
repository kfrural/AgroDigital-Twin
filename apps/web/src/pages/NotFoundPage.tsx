import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main className="not-found-page">
      <p className="landing-kicker">Página não encontrada</p>
      <h1>Essa página não existe.</h1>
      <p className="landing-lead">
        O endereço pode estar incompleto ou ter mudado. Você pode voltar para o início,
        abrir suas propriedades ou consultar a ajuda.
      </p>
      <div className="hero-actions">
        <Link className="button primary" to="/">Ir para o início</Link>
        <Link className="button secondary" to="/propriedades">Minhas propriedades</Link>
        <Link className="button" to="/ajuda">Ajuda</Link>
        <Link className="button" to="/sistema">Conheça o sistema</Link>
      </div>
    </main>
  );
}
