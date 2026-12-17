import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import BrandMark from "@/components/BrandMark";
import TerritoryScene from "@/components/TerritoryScene";

const capabilities = [
  {
    title: "Cadastro geográfico",
    description:
      "O perímetro é desenhado sobre mapa e guardado como geometria (SRID 4326). A plataforma calcula área em hectares e perímetro em metros, valores que podem ser usados no cadastro e no planejamento da propriedade.",
    use: "Útil para: delimitar gleba, conferir área declarada e organizar a base cartográfica."
  },
  {
    title: "Camadas de campo",
    description:
      "Dentro do perímetro entram lavouras, pastagens, piquetes, cercas, açudes, nascentes, estradas e construções. Cada elemento fica separado por categoria, com atributos e histórico de edição.",
    use: "Útil para: inventário rural, divisão de uso e localização de infraestrutura."
  },
  {
    title: "Leitura ambiental",
    description:
      "Quando há dado disponível, o sistema mostra relevo, drenagem, vegetação e água na mesma base. NDVI e NDWI aparecem como observações com data e fonte, não como diagnóstico fechado.",
    use: "Útil para: acompanhar mudança de cobertura, pontos de atenção e planejamento de visita."
  },
  {
    title: "Material para análise",
    description:
      "A propriedade pode ser vista em mapa, desenho técnico e painel de análise. O GeoJSON exportado permite levar a geometria para outros fluxos de trabalho.",
    use: "Útil para: relatório, conferência em campo e continuidade em SIG."
  }
];

const steps = [
  {
    number: "01",
    title: "Desenhar o perímetro",
    text: "Marque os vértices no mapa. O sistema fecha o polígono, valida a geometria e calcula medidas."
  },
  {
    number: "02",
    title: "Confirmar contexto",
    text: "O cadastro recebe município e referência fiscal quando a base oficial está disponível para o ponto desenhado."
  },
  {
    number: "03",
    title: "Montar as camadas",
    text: "Registre usos e estruturas internas: lavoura, pasto, cerca, açude, sede, curral, estrada e outros."
  },
  {
    number: "04",
    title: "Acompanhar e exportar",
    text: "Consulte observações por data, compare áreas e exporte o GeoJSON para usar no escritório ou no campo."
  }
];

const audiences = [
  {
    title: "Produtor rural",
    description:
      "Serve para enxergar a propriedade por área de uso, e não só por conta ou talão. Ajuda a localizar piquetes, água, acessos e intervenções sem depender de desenho solto em papel ou mensagem.",
    detail: "Uso típico: organizar a fazenda, planejar rodízio, registrar benfeitorias e acompanhar mudanças."
  },
  {
    title: "Engenheiro agrônomo",
    description:
      "Serve como base territorial para planejar uso, manejo e visita técnica. O mapa reúne perímetro, áreas internas e observações de vegetação/água para apoiar a leitura agronômica, sempre confirmada em campo.",
    detail: "Uso típico: recorte de talhões, priorização de vistoria, acompanhamento de vigor vegetativo e histórico de áreas."
  },
  {
    title: "Engenheiro cartógrafo / geoprocessamento",
    description:
      "Serve para estruturar a geometria da propriedade em um formato consistente (GeoJSON/SRID 4326) e conectar desenho, atributos e camadas. Não substitui levantamento legal ou topografia certificada, mas organiza a base de trabalho.",
    detail: "Uso típico: conferência geométrica, saneamento de camadas, exportação para QGIS/AutoCAD/GIS web e apoio a mapeamento temático."
  }
];

const sources = [
  ["Desenho no mapa", "Perímetro e elementos informados por quem cadastra a propriedade."],
  ["OpenStreetMap / Overpass", "Vias, água e referências de uso do solo quando existem na base pública."],
  ["Elevação (modelo digital)", "Amostras de altitude para leitura topográfica e apoio ao desenho do terreno."],
  ["Sentinel-2", "Índices NDVI e NDWI quando houver cena processada para a área e para a data."],
  ["Clima", "Precipitação e temperatura registradas como observação, com fonte e período."],
  ["IBGE / INCRA", "Município e módulo fiscal para contexto cadastral e territorial."]
];

const limits = [
  "Não substitui levantamento topográfico, georreferenciamento legal, CAR, memorial descritivo ou laudo.",
  "NDVI e NDWI são sinais de observação; não identificam causa sem verificação em campo.",
  "Alertas indicam atenção. A decisão técnica continua dependendo de contexto e vistoria.",
  "A precisão final depende da qualidade do desenho, da fonte e da data de cada camada."
];

export default function LandingPage() {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const id = hash.replace("#", "");
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash]);

  return (
    <main className="landing-page">
      <header className="landing-header">
        <nav className="landing-nav" aria-label="Navegação principal">
          <Link className="landing-brand" to="/" aria-label="AgroDigital Twin, início">
            <BrandMark className="landing-brand-mark" />
            <span className="landing-brand-text">
              <span className="landing-brand-name">AgroDigital Twin</span>
              <span className="landing-brand-tagline">Representação digital de propriedades rurais</span>
            </span>
          </Link>
          <div className="landing-nav-actions">
            <Link className="button ghost" to="/login">Entrar</Link>
            <Link className="button primary" to="/cadastro">Criar conta</Link>
          </div>
        </nav>
      </header>

      <section className="landing-hero" aria-labelledby="hero-title">
        <div className="hero-content">
          <p className="landing-kicker">Base territorial para propriedade rural</p>
          <h1 id="hero-title">O mapa da fazenda, com medida e memória.</h1>
          <p className="hero-lead">
            O AgroDigital Twin organiza a propriedade em camadas: perímetro, áreas de uso,
            água, construções e observações por data. O objetivo é simples: dar contexto
            espacial para quem planeja, mede e acompanha o campo.
          </p>
          <div className="hero-actions">
            <Link className="button primary" to="/cadastro">Criar conta</Link>
            <Link className="button secondary" to="/login">Já tenho conta</Link>
          </div>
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
            Representação ilustrativa: mapa com imagem de base, perímetro desenhado e leitura 3D do terreno.
            Na conta, os dados aparecem conforme cadastro e fontes disponíveis.
          </figcaption>
        </figure>
      </section>

      <section className="landing-section" aria-labelledby="capabilities-title">
        <div className="section-head">
          <p className="eyebrow">O que dá para fazer</p>
          <h2 id="capabilities-title">Do contorno ao acompanhamento</h2>
          <p>
            O sistema começa pelo perímetro. A partir dele, as camadas internas e as observações
            passam a ter referência espacial.
          </p>
        </div>
        <div className="capability-grid">
          {capabilities.map((item) => (
            <article className="capability-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <p className="capability-use">{item.use}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" id="como-funciona" aria-labelledby="workflow-title">
        <div className="section-head">
          <p className="eyebrow">Como funciona</p>
          <h2 id="workflow-title">Quatro passos, sem pular o básico</h2>
          <p>
            O cadastro não tenta adivinhar a propriedade. Ele organiza o que foi informado
            e o que veio de fonte pública.
          </p>
        </div>
        <ol className="workflow-list">
          {steps.map((step) => (
            <li className="workflow-item" key={step.number}>
              <span className="workflow-number">{step.number}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section" aria-labelledby="audience-title">
        <div className="section-head">
          <p className="eyebrow">Para quem</p>
          <h2 id="audience-title">Quem usa, e para quê</h2>
          <p>
            O mesmo mapa serve para funções diferentes. O valor está em deixar o território
            legível para operação, planejamento e análise.
          </p>
        </div>
        <div className="audience-grid">
          {audiences.map((item) => (
            <article className="audience-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <p className="audience-detail">{item.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" id="dados" aria-labelledby="data-title">
        <div className="section-head">
          <p className="eyebrow">Dados e limites</p>
          <h2 id="data-title">O que entra no mapa, e o que não entra</h2>
          <p>
            A plataforma combina cadastro do usuário e bases públicas. A parte importante é
            saber de onde cada camada veio e o que ela consegue afirmar.
          </p>
        </div>
        <div className="data-grid">
          <div className="data-panel">
            <h3>Fontes usadas</h3>
            <dl className="data-list">
              {sources.map(([name, desc]) => (
                <div className="data-list-row" key={name}>
                  <dt className="data-name">{name}</dt>
                  <dd className="data-desc">{desc}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="limits-panel">
            <h3>Limites importantes</h3>
            <ul>
              {limits.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="landing-cta-band" aria-labelledby="cta-title">
        <div>
          <p className="eyebrow">Começo</p>
          <h2 id="cta-title">Comece pelo perímetro.</h2>
          <p>Crie a conta, desenhe a área e vá colocando os elementos aos poucos.</p>
        </div>
        <Link className="button primary" to="/cadastro">Criar conta</Link>
      </section>

      <footer className="landing-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <BrandMark size={28} />
            <div>
              <p>AgroDigital Twin — representação digital de propriedades rurais.</p>
              <p>Observações são apoio à decisão e precisam de validação em campo.</p>
              <p>Tipografia IBM Plex / Source Serif 4 (SIL OFL)</p>
            </div>
          </div>
          <p className="footer-copyright">
            © 2026 Karla Ferreira. Projeto em desenvolvimento com o SIPA — Sistema Integrado de
            Planejamento e Análise.
          </p>
        </div>
      </footer>
    </main>
  );
}
