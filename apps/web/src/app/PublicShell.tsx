import type { PropsWithChildren } from "react";
import { Link } from "react-router-dom";

export default function PublicShell({ children }: PropsWithChildren) {
  return (
    <div className="public-shell">
      <header className="public-header">
        <Link to="/" className="public-brand">
          AgroDigital Twin
        </Link>
        <nav className="public-nav" aria-label="Acesso">
          <Link to="/#como-funciona">Como funciona</Link>
          <Link to="/login">Entrar</Link>
          <Link to="/cadastro" className="public-nav__register">
            Criar conta
          </Link>
        </nav>
      </header>
      {children}
      <footer className="public-footer">
        <span>Use as observações como apoio e confirme em campo antes de decidir.</span>
        <span className="mono">SRID 4326</span>
        <span className="public-footer__credit">Tipografia IBM Plex (SIL OFL)</span>
      </footer>
    </div>
  );
}
