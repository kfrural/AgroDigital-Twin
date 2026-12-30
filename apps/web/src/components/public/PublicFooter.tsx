import { Link } from "react-router-dom";
import BrandMark from "@/components/BrandMark";

export default function PublicFooter() {
  return (
    <footer className="public-footer">
      <div className="public-footer__inner">
        <div className="public-footer__identity">
          <BrandMark size={30} />
          <div>
            <p>AgroDigital Twin — representação digital de propriedades rurais.</p>
            <p>Observações são apoio à decisão e precisam de validação em campo.</p>
            <p className="public-footer__type">Tipografia IBM Plex / Source Serif 4 (SIL OFL)</p>
          </div>
        </div>
        <nav className="public-footer__nav" aria-label="Links públicos">
          <Link to="/">Início</Link>
          <Link to="/sistema">Sistema</Link>
          <Link to="/ajuda">Ajuda</Link>
          <Link to="/como-funciona">Passo a passo</Link>
          <Link to="/dados-e-limites">Limites dos dados</Link>
          <Link to="/pre-registro">Acesso antecipado</Link>
        </nav>
        <p className="public-footer__credit">
          © 2026 Karla Ferreira. Projeto em desenvolvimento com o SIPA — Sistema Integrado de
          Planejamento e Análise.
        </p>
      </div>
    </footer>
  );
}
