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
          <Link to="/login">Entrar</Link>
        </nav>
      </header>
      {children}
      <footer className="public-footer">
        <span>Levantamento e acompanhamento da propriedade</span>
        <span className="mono">SRID 4326</span>
      </footer>
    </div>
  );
}
