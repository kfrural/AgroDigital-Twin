import { Link } from "react-router-dom";
import BrandMark from "@/components/BrandMark";

export default function PublicHeader() {
  return (
    <header className="public-header">
      <div className="public-header__inner">
        <Link to="/" className="public-brand" aria-label="AgroDigital Twin, início">
          <BrandMark className="public-brand__mark" />
          <span className="public-brand__text">
            <span className="public-brand__name">AgroDigital Twin</span>
            <span className="public-brand__tagline">
              Representação digital de propriedades rurais
            </span>
          </span>
        </Link>

        <nav className="public-nav" aria-label="Navegação pública">
          <Link to="/#como-funciona">Como funciona</Link>
          <Link to="/#dados">Dados e limites</Link>
          <Link to="/#sistema">Conheça o sistema</Link>
          <span className="public-nav__divider" aria-hidden="true" />
          <Link to="/login">Entrar</Link>
          <Link to="/pre-registro" className="public-nav__register">Pré registro</Link>
        </nav>
      </div>
    </header>
  );
}
