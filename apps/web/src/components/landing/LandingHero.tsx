import { Link } from "react-router-dom";
import TerritoryScene from "@/components/TerritoryScene";

export default function LandingHero() {
  return (
    <section className="landing-hero" aria-labelledby="hero-title">
      <div className="hero-content">
        <p className="landing-kicker">Gestão territorial para propriedade rural</p>
        <h1 id="hero-title">Toda a sua fazenda, entendida no mapa.</h1>
        <p className="hero-lead">
          O AgroDigital Twin coloca perímetro, áreas de uso, água, construções e observações
          em uma única base visual. Você enxerga o que tem, mede com confiança e acompanha
          mudanças ao longo do tempo — no escritório e no campo.
        </p>
        <div className="hero-actions">
          <Link className="button primary" to="/pre-registro">Quero acesso antecipado</Link>
          <Link className="button secondary" to="/sistema">Conheça o sistema</Link>
        </div>
        <p className="hero-trust">Pré-registro gratuito. Sem criar conta agora. Seus dados só para contato sobre o acesso.</p>
        <dl className="hero-notes" aria-label="Características do cadastro">
          <div>
            <dt>Geometria</dt>
            <dd>SRID 4326, área em hectares e perímetro em metros.</dd>
          </div>
          <div>
            <dt>Rastreabilidade</dt>
            <dd>Origem, data e método quando a fonte existe.</dd>
          </div>
          <div>
            <dt>Uso responsável</dt>
            <dd>Observação para apoiar campo, não diagnóstico automático.</dd>
          </div>
        </dl>
      </div>

      <figure className="hero-visual">
        <div className="hero-sheet-frame">
          <TerritoryScene />
        </div>
        <figcaption className="hero-caption">
          Representação ilustrativa: mapa com imagem de base, perímetro desenhado e leitura 3D
          do terreno. Na conta, os dados aparecem conforme cadastro e fontes disponíveis.
        </figcaption>
      </figure>
    </section>
  );
}
