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
          <Link to="/#dados">Dados e limites</Link>
          <Link to="/login">Entrar</Link>
          <Link to="/cadastro" className="public-nav__register">
            Criar conta
          </Link>
        </nav>
      </header>
      {children}
      <footer className="public-footer">
        <span>AgroDigital Twin — representação digital de propriedades rurais.</span>
        <span>Observações são apoio à decisão e precisam de validação em campo.</span>
        <span className="public-footer__credit">Tipografia IBM Plex / Source Serif 4 (SIL OFL)</span>
      </footer>
    </div>
  );
}
