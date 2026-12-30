import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import BrandMark from "@/components/BrandMark";

export default function PublicHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const close = () => setMobileOpen(false);

  return (
    <header className="public-header">
      <div className="public-header__inner">
        <NavLink to="/" className="public-brand" aria-label="AgroDigital Twin, início" end onClick={close}>
          <BrandMark className="public-brand__mark" />
          <span className="public-brand__text">
            <span className="public-brand__name">AgroDigital Twin</span>
            <span className="public-brand__tagline">
              Representação digital de propriedades rurais
            </span>
          </span>
        </NavLink>

        <button
          className="public-nav-toggle"
          type="button"
          aria-expanded={mobileOpen}
          aria-controls="public-nav"
          aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
          onClick={() => setMobileOpen((open) => !open)}
        >
          <span className="public-nav-toggle__bar" aria-hidden="true" />
          <span className="public-nav-toggle__bar" aria-hidden="true" />
          <span className="public-nav-toggle__bar" aria-hidden="true" />
        </button>

        <nav id="public-nav" className={`public-nav${mobileOpen ? " is-open" : ""}`} aria-label="Navegação pública">
          <Link to="/#como-funciona" onClick={close}>Como funciona</Link>
          <NavLink to="/sistema" className={({ isActive }) => isActive ? "is-active" : undefined} onClick={close}>Conheça o sistema</NavLink>
          <Link to="/#dados" onClick={close}>Dados e limites</Link>
          <NavLink to="/ajuda" className={({ isActive }) => isActive ? "is-active" : undefined} onClick={close}>Ajuda</NavLink>
          <span className="public-nav__divider" aria-hidden="true" />
          <NavLink to="/login" className={({ isActive }) => isActive ? "is-active" : undefined} onClick={close}>Entrar</NavLink>
          <NavLink to="/pre-registro" className={({ isActive }) => `public-nav__register${isActive ? " is-active" : ""}`} onClick={close}>Quero acesso antecipado</NavLink>
        </nav>
      </div>
    </header>
  );
}
