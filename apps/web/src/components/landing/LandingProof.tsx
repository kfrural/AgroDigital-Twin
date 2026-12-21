import { Link } from "react-router-dom";

const highlights = [
  {
    title: "Perímetro sobre satélite",
    text: "A demarcação aparece sobre imagem de satélite do território. No ferramental de desenho, você marca o contorno e o sistema calcula área e perímetro."
  },
  {
    title: "Camadas que fazem sentido no campo",
    text: "Lavouras, pasto, água, cercas, estradas e construções ficam no mesmo mapa, cada uma com seus atributos."
  },
  {
    title: "Acompanhamento com origem",
    text: "Indicadores como NDVI, NDWI e clima aparecem com data e fonte. São sinais de observação, não diagnóstico."
  }
];

export default function LandingProof() {
  return (
    <section className="landing-section proof-section" aria-labelledby="proof-title">
      <div className="section-head">
        <p className="eyebrow">Dentro do sistema</p>
        <h2 id="proof-title">Feito para entender a fazenda de verdade</h2>
        <p>
          O AgroDigital Twin junta mapa, medidas e histórico em um lugar só. A ideia é simples:
          menos desenho solto, mais contexto para decidir no campo e no escritório.
        </p>
      </div>

      <div className="proof-layout">
        <figure className="proof-figure" id="como-funciona">
          <div className="proof-frame">
            <img
              src="/showcase/perimetro.png"
              width={1440}
              height={900}
              alt="Mapa em base satélite com perímetro de propriedade rural demarcado"
              loading="lazy"
            />
            <span className="showcase-stamp">Exemplo real do sistema — dados simulados</span>
          </div>
          <figcaption className="proof-caption">
            Exemplo: perímetro demarcado sobre satélite, com a propriedade inteira no enquadramento.
          </figcaption>
        </figure>

        <div className="proof-points">
          {highlights.map((item) => (
            <article className="proof-point" key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
          <Link className="button secondary proof-link" to="/sistema">
            Ver todos os módulos
          </Link>
        </div>
      </div>
    </section>
  );
}
