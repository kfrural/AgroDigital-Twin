import { capabilities } from "@/components/landing/landingContent";

export default function LandingCapabilities() {
  return (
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
  );
}
