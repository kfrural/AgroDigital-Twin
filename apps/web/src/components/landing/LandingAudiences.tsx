import { audiences } from "@/components/landing/landingContent";

export default function LandingAudiences() {
  return (
    <section className="landing-section" id="para-quem" aria-labelledby="audience-title">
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
  );
}
