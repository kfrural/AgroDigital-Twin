import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import SurveySheet from "@/components/SurveySheet";

const capabilities = [
  {
    title: "Perímetro com medida real",
    description:
      "Você desenha o contorno no mapa e a plataforma calcula área em hectares e perímetro em metros. A geometria fica registrada em SRID 4326.",
  },
  {
    title: "Elementos da propriedade",
    description:
      "Lavouras, pastagens, cercas, água e construções entram como camadas separadas. Cada registro pode carregar origem, data e observação.",
  },
  {
    title: "Leitura do território",
    description:
      "Relevo, vegetação e água aparecem sobre a mesma base cartográfica quando há dado disponível. Quando não há, o sistema mostra a falta do dado.",
  },
  {
    title: "Observações para campo",
    description:
      "NDVI, NDWI e clima entram como sinais de acompanhamento. Servem para apoiar a visita e o planejamento, não para fechar diagnóstico à distância.",
  },
];

const steps = [
  {
    number: "01",
    title: "Desenhar o perímetro",
    text: "Marque os vértices da propriedade no mapa e confira área e perímetro.",
  },
  {
    number: "02",
    title: "Conferir o enquadramento",
    text: "O sistema cruza o contorno com a malha municipal para preencher município e referência fiscal.",
  },
  {
    number: "03",
    title: "Registrar o que existe dentro",
    text: "Cadastre talhões, piquetes, açudes, cercas, casa, curral e outros pontos de uso.",
  },
  {
    number: "04",
    title: "Acompanhar com contexto",
    text: "Veja indicadores e histórico com fonte e data, sabendo o que é medido e o que ainda depende de campo.",
  },
];

const audiences = [
  {
    title: "Quem toca a fazenda",
    description:
      "Para ter o perímetro, as áreas de uso e os registros num lugar só, sem depender de arquivo solto ou memória.",
  },
  {
    title: "Quem planeja a produção",
    description:
      "Para comparar áreas, anotar intervenções e voltar no histórico quando precisar justificar uma decisão.",
  },
  {
    title: "Quem presta assistência",
    description:
      "Para chegar na propriedade com o mapa, os elementos e as observações anteriores já organizados.",
  },
];

const sources = [
  ["Desenho no mapa", "Perímetro e elementos informados por quem cadastra."],
  ["OpenStreetMap / Overpass", "Vias, água e referências de uso do solo quando existem na base pública."],
  ["Elevação", "Amostras de altitude para leitura topográfica do entorno do perímetro."],
  ["Sentinel-2", "NDVI e NDWI quando houver cena processada para a área e a data."],
  ["Clima", "Registros de precipitação e temperatura tratados como observação, com fonte e período."],
  ["IBGE / INCRA", "Município e módulo fiscal usados como referência cadastral."],
];

const limits = [
  "Não substitui levantamento topográfico, CAR, memorial descritivo, laudo ou vistoria.",
  "NDVI e NDWI mostram sinal de vegetação e água; não explicam causa sozinhos.",
  "Alerta é um aviso para olhar com cuidado, não uma conclusão pronta.",
  "Geometria desenhada na tela serve para organização e planejamento operacional.",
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
            <span className="landing-brand-mark" aria-hidden="true">▲</span>
            <span className="landing-brand-name">AgroDigital Twin</span>
          </Link>
          <div className="landing-nav-actions">
            <Link className="button ghost" to="/login">Entrar</Link>
            <Link className="button primary" to="/cadastro">Criar conta</Link>
          </div>
        </nav>
      </header>

      <section className="landing-hero" aria-labelledby="hero-title">
        <div className="hero-content">
          <p className="landing-kicker">Cadastro territorial para propriedade rural</p>
          <h1 id="hero-title">O mapa da fazenda, com medida e memória.</h1>
          <p className="hero-lead">
            Desenhe o perímetro, registre lavouras, piquetes, água e construções,
            e acompanhe observações do território em uma base só. Cada dado fica
            ligado a uma fonte, uma data e um método.
          </p>
          <div className="hero-actions">
            <Link className="button primary" to="/cadastro">Criar conta</Link>
            <Link className="button secondary" to="/login">Já tenho conta</Link>
          </div>
          <dl className="hero-notes" aria-label="Características do cadastro">
            <div>
              <dt>Geometria</dt>
              <dd>SRID 4326, com área e perímetro calculados</dd>
            </div>
            <div>
              <dt>Registro</dt>
              <dd>Origem, data e método quando disponíveis</dd>
            </div>
            <div>
              <dt>Leitura</dt>
              <dd>Observação para apoiar campo, não diagnóstico automático</dd>
            </div>
          </dl>
        </div>

        <figure className="hero-visual">
          <div className="hero-sheet-frame">
            <SurveySheet />
          </div>
          <figcaption className="hero-caption">
            Exemplo ilustrativo de perímetro e elementos internos. Os dados reais aparecem
            depois que a propriedade é cadastrada.
          </figcaption>
        </figure>
      </section>

      <section className="landing-section" aria-labelledby="capabilities-title">
        <div className="section-head">
          <p className="eyebrow">O que dá para fazer</p>
          <h2 id="capabilities-title">Do contorno ao acompanhamento</h2>
          <p>
            O ponto de partida é simples: onde a propriedade fica e até onde ela vai.
            Depois disso, o restante ganha contexto.
          </p>
        </div>
        <div className="capability-grid">
          {capabilities.map((item) => (
            <article className="capability-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" id="como-funciona" aria-labelledby="workflow-title">
        <div className="section-head">
          <p className="eyebrow">Como funciona</p>
          <h2 id="workflow-title">Quatro passos, sem pular o básico</h2>
          <p>
            O cadastro não tenta adivinhar a propriedade. Ele organiza o que foi
            informado e o que veio de fonte pública.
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
          <h2 id="audience-title">Quem usa no dia a dia</h2>
        </div>
        <div className="audience-grid">
          {audiences.map((item) => (
            <article className="audience-card" key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" id="dados" aria-labelledby="data-title">
        <div className="section-head">
          <p className="eyebrow">Dados e limites</p>
          <h2 id="data-title">O que entra no mapa, e o que não entra</h2>
          <p>
            A plataforma junta cadastro do usuário e bases públicas. A parte importante
            é saber de onde cada camada veio.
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
          <p className="footer-brand">AgroDigital Twin</p>
          <p className="footer-copyright">
            © 2026 Karla Ferreira. Projeto em desenvolvimento com o SIPA — Sistema Integrado de
            Planejamento e Análise.
          </p>
          <p className="footer-disclaimer">
            As informações exibidas têm finalidade de apoio ao planejamento. Dados públicos e
            observações automáticas devem ser conferidos em campo antes de qualquer decisão técnica.
          </p>
        </div>
      </footer>
    </main>
  );
}
