import { useRef, useState, type KeyboardEvent } from "react";
import { showcasePanels } from "./landingContent";

function PlaceholderImage({ alt, caption }: { alt: string; caption: string }) {
  return (
    <div className="showcase-placeholder" role="img" aria-label={alt}>
      <div className="placeholder-content">
        <svg viewBox="0 0 400 280" className="placeholder-svg" aria-hidden="true">
          <rect x="20" y="20" width="360" height="240" rx="8" fill="none" stroke="#c8d4cc" strokeWidth="2" strokeDasharray="8,6"/>
          <circle cx="200" cy="140" r="24" fill="none" stroke="#c8d4cc" strokeWidth="2"/>
          <path d="M200 124v32M184 140h32" stroke="#c8d4cc" strokeWidth="2" strokeLinecap="round"/>
        </svg>
        <p className="placeholder-caption">{caption}</p>
        <p className="placeholder-hint">Imagem simulada — será substituída por captura real</p>
      </div>
    </div>
  );
}

export default function LandingShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [imageError, setImageError] = useState<string | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const panel = showcasePanels[activeIndex] ?? showcasePanels[0]!;

  const moveTo = (nextIndex: number) => {
    const count = showcasePanels.length;
    const index = (nextIndex + count) % count;
    setActiveIndex(index);
    tabRefs.current[index]?.focus();
    const el = tabRefs.current[index];
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveTo(index + 1);
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveTo(index - 1);
    }
    if (event.key === "Home") {
      event.preventDefault();
      moveTo(0);
    }
    if (event.key === "End") {
      event.preventDefault();
      moveTo(showcasePanels.length - 1);
    }
  };

  const scrollTabs = (direction: -1 | 1) => {
    const container = tabsContainerRef.current;
    if (container) {
      const scrollAmount = 300;
      container.scrollBy({ top: direction * scrollAmount, behavior: "smooth" });
    }
  };

  const handleImageError = () => {
    setImageError(panel.image);
  };

  const handleImageLoad = () => {
    setImageError(null);
  };

  const showPlaceholder = imageError === panel.image;

  return (
    <section className="landing-section showcase-section" id="sistema" aria-labelledby="showcase-title">
      <div className="showcase-head">
        <p className="landing-kicker">Na prática</p>
        <h2 id="showcase-title">Conheça o sistema</h2>
        <p>
          {showcasePanels.length} módulos da mesma propriedade — do perímetro ao dashboard executivo.
          Cada quadro mostra a interface real ou simulada, alimentada por dados de demonstração.
        </p>
      </div>

      <div className="showcase-layout">
        <div className="showcase-tabs-wrapper" ref={tabsContainerRef}>
          <button
            type="button"
            className="tab-scroll-btn tab-scroll-prev"
            aria-label="Rolar abas para cima"
            onClick={() => scrollTabs(-1)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M18 15l-6-6-6 6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
          <div className="showcase-tabs" role="tablist" aria-label="Recursos do sistema">
            {showcasePanels.map((item, index) => (
              <button
                key={item.id}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                id={`showcase-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={index === activeIndex}
                aria-controls={`showcase-panel-${item.id}`}
                tabIndex={index === activeIndex ? 0 : -1}
                onClick={() => setActiveIndex(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                className={index === activeIndex ? "active" : ""}
              >
                <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                {item.tab}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="tab-scroll-btn tab-scroll-next"
            aria-label="Rolar abas para baixo"
            onClick={() => scrollTabs(1)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
        </div>

        <div
          className="showcase-panel"
          id={`showcase-panel-${panel.id}`}
          role="tabpanel"
          aria-labelledby={`showcase-tab-${panel.id}`}
          tabIndex={0}
        >
          <div className="showcase-frame">
            {showPlaceholder ? (
              <PlaceholderImage alt={panel.alt} caption={panel.caption} />
            ) : (
              <img
                src={`/showcase/${panel.image}.${panel.imageExt ?? "png"}`}
                alt={panel.alt}
                loading="lazy"
                onError={handleImageError}
                onLoad={handleImageLoad}
              />
            )}
            <span className="showcase-stamp">Simulação — dados gerados para demonstração</span>
          </div>
          <div className="showcase-notes">
            <p className="showcase-caption">{panel.caption}</p>
            <p className="showcase-note">{panel.note}</p>
            <p className="showcase-limit">
              O que aparece aqui é apoio à leitura do território. Não é laudo,
              diagnóstico nem substitui conferência em campo.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}