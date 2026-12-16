import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import ProcessTrail from "@/components/ProcessTrail";

const capabilities = [
  {
    icon: "🗺️",
    title: "Perímetro e Área Precisos",
    description:
      "Desenhe o contorno da propriedade no mapa interativo. A plataforma calcula área em hectares, perímetro em metros e registra a geometria em SRID 4326 com projeção UTM para métricas corretas.",
    technical: "Validação topológica, SRID 4326, cálculo UTM, 3+ vértices",
  },
  {
    icon: "🏔️",
    title: "Camadas Territoriais Integradas",
    description:
      "Visualize relevo (elevação, declividade, orientação), vegetação (NDVI/cobertura), água (corpos hídricos, drenagem) e elementos cadastrados sobre a mesma base cartográfica, com origem, data e método.",
    technical: "DEM SRTM, Sentinel-2 NDVI/NDWI, OSM Overpass, SRID 4326",
  },
  {
    icon: "🌾",
    title: "Gestão de Áreas Produtivas",
    description:
      "Cadastre lavouras, piquetes, pastagens, cercas, pontos de água, instalações e infraestrutura. Cada elemento fica ligado à propriedade com categoria, geometria, atributos e histórico.",
    technical: "Polígonos/Linhas/Pontos, atributos JSON, versionamento, rastreabilidade",
  },
  {
    icon: "📊",
    title: "Sinais para Decisão Técnica",
    description:
      "Indicadores (NDVI, NDWI, clima) e alertas aparecem como observações rastreáveis com origem, data, método, confiança e estado de validação. Apoiam a decisão, não substituem vistoria.",
    technical: "Séries temporais, comparação entre áreas, validação humana, LGPD",
  },
];

const audiences = [
  {
    icon: "👨‍🌾",
    title: "Produtor Rural",
    description:
      "Organiza o território da fazenda em um único lugar: perímetro, talhões, piquetes, recursos hídricos, instalações e histórico de observações. Acesso offline-first para uso no campo.",
    outcome: "Menos planilhas, mais controle territorial.",
  },
  {
    icon: "👷",
    title: "Engenheiro Agrônomo / Cartógrafo",
    description:
      "Base geográfica pronta para análises: DEM processado, curvas de nível, declividade, orientação de vertentes, microbacias, drenagem. Exportação GeoJSON/GeoPackage para SIG (QGIS, ArcGIS).",
    outcome: "Base técnica pronta para projetos, licenciamento e planejamento.",
  },
  {
    icon: "🔬",
    title: "Assistência Técnica & Cooperativas",
    description:
      "Chega à visita com contexto completo: delimitações, camadas ambientais, registros prévios, séries de NDVI e alertas. Gera relatórios técnicos com rastreabilidade para auditoria.",
    outcome: "Visitas mais eficientes, relatórios padronizados.",
  },
];

const dataSources = [
  { name: "Desenho do usuário", desc: "Perímetro e elementos internos informados no mapa interativo.", icon: "✏️" },
  { name: "Modelo Digital de Elevação (SRTM/COPDEM)", desc: "Amostras de altitude, declividade, orientação, curvas de nível e drenagem.", icon: "🏔️" },
  { name: "Sentinel-2 (Copernicus)", desc: "NDVI, NDWI e máscaras de nuvem recortadas pelo perímetro da propriedade.", icon: "🛰️" },
  { name: "OpenStreetMap (Overpass API)", desc: "Hidrografia, vias, uso do solo e construções quando disponíveis.", icon: "🗺️" },
  { name: "INMET / NASA POWER", desc: "Séries de precipitação, temperatura, evapotranspiração e balanço hídrico.", icon: "🌡️" },
  { name: "IBGE / INCRA", desc: "Malha municipal oficial e módulos fiscais para classificação fundiária.", icon: "📋" },
];

export default function LandingPage() {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const id = hash.replace("#", "");
    const element = document.getElementById(id);
    element?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash]);

  return (
    <main className="landing-page">
      <header className="landing-header">
        <nav className="landing-nav" aria-label="Navegação principal">
          <Link className="landing-brand" to="/" aria-label="AgroDigital Twin - Início">
            <span className="brand-mark" aria-hidden="true">▲</span>
            <span className="brand-text">AgroDigital Twin</span>
          </Link>
          <div className="landing-nav-actions">
            <Link className="button ghost" to="/login">Entrar</Link>
            <Link className="button primary" to="/cadastro">Criar conta</Link>
          </div>
        </nav>
      </header>

      <section className="landing-hero" aria-labelledby="hero-title">
        <div className="hero-content">
          <span className="hero-badge">MVP em validação · Minas Gerais</span>
          <h1 id="hero-title">A propriedade rural, lida como território inteligente.</h1>
          <p className="hero-lead">
            Do perímetro à decisão: desenhe a fazenda, organize talhões, piquetes, água e infraestrutura.
            Camadas de relevo, vegetação e água prontas para engenharia, planejamento e vistoria.
            Cada dado carrega origem, data, método e estado de validação.
          </p>
          <div className="hero-actions">
            <Link className="button primary hero-cta" to="/cadastro">
              Começar agora — grátis no MVP
            </Link>
            <Link className="button secondary" to="#demo">Ver demonstração</Link>
          </div>
          <dl className="hero-meta" aria-label="Indicadores da plataforma">
            <div><dt>853</dt><dd>municípios MG com malha oficial</dd></div>
            <div><dt>10m</dt><dd>resolução Sentinel-2</dd></div>
            <div><dt>SRID 4326</dt><dd>geometria padrão mundial</dd></div>
            <div><dt>UTM</dt><dd>área/perímetro em hectares/metros</dd></div>
          </dl>
        </div>
        <div className="hero-visual" aria-label="Demonstração da interface">
          <div className="hero-mockup" id="demo">
            <div className="mockup-tabs" role="tablist" aria-label="Visões da propriedade">
              <button role="tab" aria-selected="true" className="active">🗺️ Mapa 2D</button>
              <button role="tab" aria-selected="false">🏔️ Desenho 3D</button>
              <button role="tab" aria-selected="false">📊 Análise</button>
            </div>
            <div className="mockup-viewport" role="tabpanel">
              <div className="mockup-map">
                <div className="mockup-layer vegetation" aria-label="Camada de vegetação"></div>
                <div className="mockup-layer water" aria-label="Camada de água"></div>
                <div className="mockup-layer terrain" aria-label="Camada de relevo"></div>
                <div className="mockup-property" aria-label="Perímetro da propriedade"></div>
                <div className="mockup-elements" aria-label="Elementos internos"></div>
                <div className="mockup-legend">
                  <span className="legend-item"><em className="veg"></em>Vegetação (NDVI)</span>
                  <span className="legend-item"><em className="water"></em>Água (NDWI)</span>
                  <span className="legend-item"><em className="terrain"></em>Relevo (DEM)</span>
                  <span className="legend-item"><em className="property"></em>Perímetro</span>
                </div>
                <div className="mockup-toolbar" aria-label="Ferramentas do mapa">
                  <button title="Zoom in">＋</button>
                  <button title="Zoom out">−</button>
                  <button title="Enquadrar" className="active">◎</button>
                  <button title="Camadas" className="active">⬜</button>
                  <button title="Medir">📏</button>
                </div>
                <div className="mockup-scale" aria-label="Escala aproximada">1:5.000</div>
              </div>
            </div>
            <div className="mockup-sidebar">
              <div className="sidebar-card">
                <h4>Fazenda Modelo — Santa Bárbara/MG</h4>
                <dl className="sidebar-meta">
                  <div><dt>Área</dt><dd>127,3 ha</dd></div>
                  <div><dt>Perímetro</dt><dd>4.890 m</dd></div>
                  <div><dt>Classificação</dt><dd>Média (4–15 módulos fiscais)</dd></div>
                  <div><dt>Módulo fiscal</dt><dd>20 ha</dd></div>
                  <div><dt>Validação</dt><dd className="validated">Confirmada</dd></div>
                </dl>
              </div>
              <div className="sidebar-card">
                <h4>Camadas ativas</h4>
                <ul className="layer-list">
                  <li><label><input type="checkbox" checked /> Vegetação (NDVI)</label></li>
                  <li><label><input type="checkbox" checked /> Água (NDWI)</label></li>
                  <li><label><input type="checkbox" checked /> Relevo (DEM)</label></li>
                  <li><label><input type="checkbox" /> Curvas de nível</label></li>
                  <li><label><input type="checkbox" /> Declividade</label></li>
                  <li><label><input type="checkbox" /> Microbacias</label></li>
                </ul>
              </div>
              <div className="sidebar-card">
                <h4>Elementos cadastrados</h4>
                <ul className="element-summary">
                  <li><span className="dot lavoura"></span> Lavouras — 3</li>
                  <li><span className="dot paddock"></span> Piquetes — 5</li>
                  <li><span className="dot agua"></span> Água — 2</li>
                  <li><span className="dot cerca"></span> Cercas — 4</li>
                  <li><span className="dot casa"></span> Instalações — 1</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section" aria-labelledby="capabilities-title">
        <div className="section-head">
          <span className="eyebrow">O que a plataforma faz</span>
          <h2 id="capabilities-title">Do contorno à decisão técnica</h2>
          <p>
            O fluxo começa simples: localize a propriedade e desenhe o perímetro.
            A partir disso, a plataforma organiza camadas geográficas e elementos operacionais
            prontos para uso por engenheiros, agrônomos, cartógrafos e produtores.
          </p>
        </div>
        <div className="capability-grid">
          {capabilities.map((item) => (
            <article className="capability-card" key={item.title}>
              <div className="capability-card__icon" aria-hidden="true">{item.icon}</div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <code className="capability-tech">{item.technical}</code>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" id="como-funciona" aria-labelledby="flow-title">
        <div className="section-head">
          <span className="eyebrow">Ciclo de trabalho</span>
          <h2 id="flow-title">Como funciona</h2>
          <p>
            O fluxo previsto pela proposta vai da delimitação à decisão. O que já está
            disponível no MVP aparece marcado como "nesta fase".
          </p>
        </div>
        <ProcessTrail />
      </section>

      <section className="landing-section" id="drawing3d" aria-labelledby="drawing-title">
        <div className="section-head">
          <span className="eyebrow">Visualização técnica</span>
          <h2 id="drawing-title">Desenho técnico 3D com camadas de terreno</h2>
          <p>
            O visor técnico mostra o perímetro, elementos internos e camadas de terreno
            (vegetação, água, relevo) com zoom livre, fit-to-bounds, legenda, escala e
            controles de visibilidade. Exportação GeoJSON RFC 7946 com rastreabilidade completa.
          </p>
        </div>
        <div className="drawing-showcase">
          <div className="showcase-features">
            <div className="feature-row">
              <span className="feature-icon">🎯</span>
              <div>
                <h4>Fit-to-bounds automático</h4>
                <p>O desenho abre enquadrado no perímetro da propriedade, não em centro fixo.</p>
              </div>
            </div>
            <div className="feature-row">
              <span className="feature-icon">🌿</span>
              <div>
                <h4>Vegetação e água do Sentinel-2</h4>
                <p>NDVI/NDWI recortados pelo perímetro, com máscara de nuvem e data da cena.</p>
              </div>
            </div>
            <div className="feature-row">
              <span className="feature-icon">🏔️</span>
              <div>
                <h4>Relevo amostrado (DEM)</h4>
                <p>Grade de altitude, curvas de nível, declividade e orientação de vertentes.</p>              </div>
            </div>
            <div className="feature-row">
              <span className="feature-icon">📐</span>
              <div>
                <h4>Medições e exportação</h4>
                <p>Área, perímetro, vértices, escala gráfica. GeoJSON com origem, método, confiança.</p>
              </div>
            </div>
            <div className="feature-row">
              <span className="feature-icon">♿</span>
              <div>
                <h4>Acessível por teclado</h4>
                <p>Navegação, zoom, seleção e legendas totalmente operáveis sem mouse.</p>              </div>
            </div>
          </div>
          <div className="showcase-visual" aria-label="Ilustração do desenho 3D">
            <div className="drawing-illustration">
              <svg viewBox="0 0 400 300" aria-hidden="true" className="drawing-svg">
                <defs>
                  <linearGradient id="terrainGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#1b4d3e" />
                    <stop offset="50%" stopColor="#2d6a4f" />
                    <stop offset="100%" stopColor="#40916c" />
                  </linearGradient>
                  <linearGradient id="waterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#1e5f74" />
                    <stop offset="100%" stopColor="#2e86ab" />
                  </linearGradient>
                  <linearGradient id="vegGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#1b4332" />
                    <stop offset="100%" stopColor="#2d6a4f" />
                  </linearGradient>
                </defs>
                {/* Terrain base */}
                <path d="M20,280 Q80,200 140,260 T260,240 T380,270 L380,300 L20,300 Z" fill="url(#terrainGrad)" opacity="0.9" />
                {/* Water body */}
                <ellipse cx="300" cy="220" rx="55" ry="25" fill="url(#waterGrad)" opacity="0.8" />
                {/* Vegetation patches */}
                <path d="M40,260 Q60,200 100,240 T180,220 T240,250 L240,280 L40,280 Z" fill="url(#vegGrad)" opacity="0.7" />
                <path d="M280,250 Q310,200 340,230 T390,240 L390,280 L280,280 Z" fill="url(#vegGrad)" opacity="0.6" />
                {/* Property boundary */}
                <path d="M60,250 L120,200 L220,210 L280,240 L260,270 L180,280 L80,270 Z" fill="none" stroke="#fefae0" strokeWidth="2.5" strokeDasharray="8,4" opacity="0.95" />
                {/* Elements */}
                <circle cx="100" cy="220" r="6" fill="#fefae0" opacity="0.9" />
                <circle cx="180" cy="230" r="5" fill="#e9c46a" opacity="0.9" />
                <circle cx="240" cy="240" r="5" fill="#e76f51" opacity="0.9" />
                <circle cx="340" cy="225" r="4" fill="#2a9d8f" opacity="0.9" />
                {/* Scale bar */}
                <rect x="20" y="260" width="80" height="4" fill="#fefae0" opacity="0.9" />
                <text x="60" y="278" fontSize="10" fill="#fefae0" textAnchor="middle" fontFamily="monospace">200 m</text>
                {/* North arrow */}
                <g transform="translate(360, 40)">
                  <polygon points="0,-15 10,5 -10,5" fill="#fefae0" />
                  <text x="0" y="25" fontSize="10" fill="#fefae0" textAnchor="middle" fontFamily="monospace">N</text>
                </g>
              </svg>
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section" aria-labelledby="audiences-title">
        <div className="section-head">
          <span className="eyebrow">Para quem</span>
          <h2 id="audiences-title">Feito para quem decide no campo</h2>
          <p>
            Diferentes perfis, mesma base geográfica. A plataforma adapta a profundidade
            sem restringir recursos avançados.
          </p>
        </div>
        <div className="audience-grid">
          {audiences.map((item) => (
            <article className="audience-card" key={item.title}>
              <div className="audience-icon" aria-hidden="true">{item.icon}</div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <div className="audience-outcome">{item.outcome}</div>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" id="dados" aria-labelledby="data-title">
        <div className="section-head">
          <span className="eyebrow">Fontes e transparência</span>
          <h2 id="data-title">Dados combinados com rastreabilidade total</h2>
          <p>
            A plataforma integra o que o usuário informa com fontes públicas oficiais.
            Cada camada expõe origem, data da observação, método de obtenção,
            confiança (quando aplicável) e estado de validação.
            Se não há dado confiável, o sistema mostra "indisponível" — nunca inventa.
          </p>
        </div>
        <div className="data-grid">
          <ul className="data-list">
            {dataSources.map((source) => (
              <li key={source.name}>
                <span className="data-icon" aria-hidden="true">{source.icon}</span>
                <span className="data-name">{source.name}</span>
                <span className="data-desc">{source.desc}</span>
              </li>
            ))}
          </ul>
          <div className="limits-panel">
            <h3>Limites importantes — o que a plataforma NÃO faz</h3>
            <ul>
              <li>Não substitui levantamento topográfico, CAR, laudo agronômico ou vistoria em campo.</li>
              <li>NDVI/NDWI são indicadores de observação — não diagnóstico fitossanitário nem produtividade.</li>
              <li>Alertas são sinais para verificação — não prescrição automática.</li>
              <li>Geometrias desenhadas têm finalidade operacional — não certificação fundiária.</li>
              <li>Dados externos dependem de cobertura, data, resolução e qualidade da fonte original.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="landing-cta-band" aria-labelledby="cta-title">
        <div>
          <h2 id="cta-title">Comece pelo perímetro.</h2>
          <p>Crie sua conta, desenhe a propriedade e organize os elementos por área. Grátis no MVP.</p>
        </div>
        <Link className="button primary cta-button" to="/cadastro">Criar minha conta</Link>
      </section>

      <footer className="landing-footer">
        <div className="footer-content">
          <p className="footer-copyright">
            © 2026 Karla Ferreira em conjunto com SIPA — Sistema Integrado de Planejamento e Análise.
            Todos os direitos reservados.
          </p>
          <p className="footer-disclaimer">
            AgroDigital Twin é uma plataforma de apoio ao planejamento rural.
            Não substitui levantamentos profissionais, licenciamento ambiental, CAR ou regularização fundiária.
          </p>
          <nav className="footer-links" aria-label="Links do rodapé">
            <Link to="/privacidade">Privacidade</Link>
            <Link to="/termos">Termos de uso</Link>
            <Link to="/docs">Documentação</Link>
            <Link to="https://github.com/kfrural/AgroDigital-Twin" target="_blank" rel="noopener">GitHub</Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}