import { Link } from "react-router-dom";
import { showcasePanels } from "@/components/landing/landingContent";

function moduleStatus(panel: { imageExt?: string }) {
  return panel.imageExt === "svg" ? "Exemplo simulado" : "Captura real do sistema";
}

const groups = [
  { label: "Território", ids: ["perimetro", "mapa3d", "demarcacao", "talhoes", "hidrica", "camadas"] },
  { label: "Produção e operação", ids: ["estoque", "piquetes", "construcoes", "manejo", "maquinas"] },
  { label: "Planejamento e leitura", ids: ["planejamento", "financeiro", "clima", "satelite", "solo", "dashboard"] },
  { label: "Entrega", ids: ["relatorios", "mobile", "integracao", "desenho", "analise", "observacoes", "exportacao"] }
];

export default function SystemPage() {
  return (
    <main className="system-page">
      <section className="system-hero" aria-labelledby="system-title">
        <p className="landing-kicker">Conheça o sistema</p>
        <h1 id="system-title">Cada módulo, com exemplo e explicação.</h1>
        <p className="system-lead">
          Esta página mostra o que o AgroDigital Twin faz na prática. Os exemplos com dados
          são de uma propriedade simulada, identificada como demonstração. Onde o módulo já
          existe no produto, a imagem é uma captura real da interface; onde ainda está em
          evolução, aparece um exemplo visual simulado para deixar claro o que será entregue.
        </p>
        <div className="system-hero__meta" aria-label="Como ler esta página">
          <span>Base cartográfica por satélite</span>
          <span>Dados de demonstração, sem produtor real</span>
          <span>Observação de apoio, não diagnóstico</span>
        </div>
      </section>

      <nav className="system-index" aria-label="Índice de módulos">
        {groups.map((group) => (
          <div className="system-index__group" key={group.label}>
            <p>{group.label}</p>
            <div className="system-index__links">
              {group.ids.map((id) => {
                const panel = showcasePanels.find((p) => p.id === id);
                if (!panel) return null;
                return <a href={`#modulo-${panel.id}`} key={id}>{panel.tab}</a>;
              })}
            </div>
          </div>
        ))}
      </nav>

      <section className="system-guide" aria-label="Guia dos módulos">
        {showcasePanels.map((panel, index) => {
          const src = `/showcase/${panel.image}.${panel.imageExt ?? "png"}`;
          const simulated = panel.imageExt === "svg";
          return (
            <article className="system-module" id={`modulo-${panel.id}`} key={panel.id}>
              <div className="system-module__text">
                <p className="system-module__index">
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <span className="system-module__status">{moduleStatus(panel)}</span>
                </p>
                <h2>{panel.tab}</h2>
                <p className="system-module__caption">{panel.caption}</p>
                <p className="system-module__note">{panel.note}</p>
                <details className="system-module__limit">
                  <summary>Limites de uso</summary>
                  <p>Exemplo de apoio à leitura do território. Não substitui vistoria, medição legal ou laudo técnico.</p>
                </details>
              </div>
              <figure className="system-module__figure">
                <div className="system-module__frame">
                  <img src={src} alt={panel.alt} loading="lazy" width={1440} height={900} />
                  <span className="showcase-stamp">
                    {simulated ? "Simulação — exemplo visual" : "Simulação — captura real com dados de demonstração"}
                  </span>
                </div>
                <figcaption className="system-module__figcaption">{panel.caption}</figcaption>
              </figure>
            </article>
          );
        })}
      </section>

      <section className="landing-cta-band system-cta" aria-labelledby="system-cta-title">
        <div>
          <p className="eyebrow">Próximo passo</p>
          <h2 id="system-cta-title">Quer ver isso na sua propriedade?</h2>
          <p>Deixe seu contato para saber quando o acesso estiver disponível.</p>
        </div>
        <div className="hero-actions">
          <Link className="button primary" to="/pre-registro">Quero acesso antecipado</Link>
          <Link className="button secondary" to="/">Voltar para o início</Link>
        </div>
      </section>
    </main>
  );
}
