import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import ProcessTrail from "@/components/ProcessTrail";
import SurveySheet from "@/components/SurveySheet";

const capabilities = [
  {
    icon: "▢",
    title: "Perímetro e área",
    description:
      "Desenhe o contorno da propriedade no mapa. A plataforma calcula área, perímetro e registra a geometria em SRID 4326."
  },
  {
    icon: "◌",
    title: "Camadas do território",
    description:
      "Visualize relevo, vegetação, água e elementos cadastrados sobre a mesma base cartográfica, com origem e data quando disponíveis."
  },
  {
    icon: "▦",
    title: "Lavouras e piquetes",
    description:
      "Cadastre áreas produtivas, cercas, pontos de água e instalações. Cada elemento fica ligado à propriedade e pode ser revisado."
  },
  {
    icon: "△",
    title: "Sinais para decisão",
    description:
      "Indicadores e alertas aparecem como observações rastreáveis. Eles apoiam a decisão, mas não substituem vistoria técnica."
  }
];

const audiences = [
  {
    title: "Produtor rural",
    description:
      "Organiza o território da fazenda em um único lugar: perímetro, áreas de uso, recursos hídricos e histórico de observações."
  },
  {
    title: "Planejador agrícola",
    description:
      "Usa a representação geográfica para comparar áreas, registrar intervenções e acompanhar mudanças com base em dados e campo."
  },
  {
    title: "Assistência técnica",
    description:
      "Chega à visita com contexto: localização, delimitações, camadas ambientais e registros prévios da propriedade."
  }
];

const dataSources = [
  { name: "Desenho do usuário", desc: "Perímetro e elementos internos informados no mapa." },
  { name: "OpenStreetMap / Overpass", desc: "Referências de vias, água e uso do solo, quando disponíveis." },
  { name: "Dados de elevação", desc: "Amostras de altitude para leitura topográfica do perímetro." },
  { name: "Sentinel / índices", desc: "NDVI e NDWI quando houver observação processada para a área." },
  { name: "Clima", desc: "Séries e estimativas registradas como observação, não como previsão garantida." }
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
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-copy">
          <p className="landing-kicker">Plataforma de inteligência geográfica rural</p>
          <h1 id="landing-title">A propriedade rural, lida como território.</h1>
          <p className="landing-lead">
            O AgroDigital Twin transforma o perímetro da fazenda em uma base digital
            para organizar áreas, lavouras, piquetes, recursos hídricos e observações.
            Cada dado carrega origem e contexto para apoiar decisões de campo.
          </p>
          <div className="landing-actions">
            <Link className="button primary landing-cta" to="/cadastro">
              Criar conta
            </Link>
            <Link className="button secondary" to="/login">
              Entrar
            </Link>
          </div>
          <dl className="landing-meta">
            <div>
              <dt>Base geográfica</dt>
              <dd>Geometria em SRID 4326, com área calculada em hectares.</dd>
            </div>
            <div>
              <dt>Uso previsto</dt>
              <dd>Produtores, planejadores e assistência técnica.</dd>
            </div>
            <div>
              <dt>Princípio</dt>
              <dd>Observação rastreável, validação humana.</dd>
            </div>
          </dl>
        </div>
        <SurveySheet />
      </section>

      <section className="landing-section" aria-labelledby="capabilities-title">
        <div className="landing-section__head">
          <p className="eyebrow">O que a plataforma faz</p>
          <h2 id="capabilities-title">Do contorno ao acompanhamento</h2>
          <p>
            O sistema começa simples: localizar a propriedade e desenhar o perímetro.
            A partir disso, organiza camadas e elementos para uso operacional.
          </p>
        </div>
        <div className="capability-grid">
          {capabilities.map((item) => (
            <article className="capability-card" key={item.title}>
              <div className="capability-card__icon" aria-hidden="true">{item.icon}</div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" id="como-funciona" aria-labelledby="flow-title">
        <div className="landing-section__head">
          <p className="eyebrow">Ciclo de trabalho</p>
          <h2 id="flow-title">Como funciona</h2>
          <p>
            O fluxo previsto pela proposta vai da delimitação à decisão. O que já está
            disponível no MVP aparece marcado como “nesta fase”.
          </p>
        </div>
        <ProcessTrail />
      </section>

      <section className="landing-section" aria-labelledby="audience-title">
        <div className="landing-section__head">
          <p className="eyebrow">Para quem</p>
          <h2 id="audience-title">Uso real no planejamento rural</h2>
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
        <div className="landing-section__head">
          <p className="eyebrow">Dados e limites</p>
          <h2 id="data-title">Transparência sobre o que o mapa mostra</h2>
          <p>
            A plataforma combina dados informados pelo usuário com fontes públicas
            quando disponíveis. Quando não há dado confiável, o sistema deve mostrar
            indisponibilidade, não inventar.
          </p>
        </div>
        <div className="data-grid">
          <ul className="data-list">
            {dataSources.map((source) => (
              <li key={source.name}>
                <span className="data-list__name">{source.name}</span>
                <span className="data-list__desc">{source.desc}</span>
              </li>
            ))}
          </ul>
          <div className="limits-panel">
            <h3>Limites importantes</h3>
            <p>
              O AgroDigital Twin não substitui levantamento topográfico, CAR, laudo
              agronômico, diagnóstico fitossanitário ou vistoria em campo.
            </p>
            <ul>
              <li>NDVI e NDWI são indicadores de observação.</li>
              <li>Alertas são sinais que precisam de confirmação.</li>
              <li>Geometrias desenhadas pelo usuário têm finalidade operacional.</li>
              <li>Dados externos dependem de cobertura, data e qualidade da fonte.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="landing-cta-band" aria-labelledby="cta-title">
        <div>
          <h2 id="cta-title">Comece pelo perímetro.</h2>
          <p>Crie uma conta, desenhe a propriedade e organize os elementos por área.</p>
        </div>
        <Link className="button primary" to="/cadastro">Criar minha conta</Link>
      </section>
    </main>
  );
}
