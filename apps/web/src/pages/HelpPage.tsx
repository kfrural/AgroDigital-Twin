import { Link } from "react-router-dom";

const steps = [
  {
    title: "Crie sua conta e a primeira propriedade",
    text: "Comece por Propriedades > Nova propriedade. Você pode desenhar o perímetro no mapa, buscar a localidade ou importar um arquivo GeoJSON/KML válido.",
    to: "/propriedades/nova",
    action: "Criar propriedade"
  },
  {
    title: "Confira área, perímetro e dados básicos",
    text: "Depois de salvar, revise nome, município, estado e atividades. A área e o perímetro são calculados a partir da geometria salva.",
    to: "/propriedades",
    action: "Ver minhas propriedades"
  },
  {
    title: "Cadastre os elementos do território",
    text: "Registre lavouras, piquetes, cercas, água, casa, galpão, curral, estradas e quintal. Cada categoria tem modo de marcação próprio: ponto, linha ou polígono.",
    to: "/propriedades",
    action: "Abrir uma propriedade"
  },
  {
    title: "Use as observações com origem conhecida",
    text: "Em Observações e em Observação por satélite você encontra NDVI, NDWI, clima e sinais com fonte, data e método. São indicadores de observação, não diagnóstico.",
    to: "/propriedades",
    action: "Ver observações"
  },
  {
    title: "Processe Sentinel-2 quando quiser",
    text: "Na tela de desenho, Processar Sentinel-2 cria sugestões de água e cobertura do solo a partir de imagens reais recortadas pelo perímetro. Nada entra como verdade sem sua revisão.",
    to: "/propriedades",
    action: "Processar a partir de uma propriedade"
  },
  {
    title: "Valide sugestões e exporte o relatório",
    text: "Confirme, corrija ou rejeite sugestões pendentes. Ao final, baixe o GeoJSON ou gere o relatório HTML/GeoJSON com avisos e limitações.",
    to: "/propriedades",
    action: "Revisar e exportar"
  }
];

const questions = [
  {
    question: "Os dados simulados podem ser confundidos com dados reais?",
    answer: "Não. A propriedade demo e seus elementos são identificados como simulados na tela, na origem e nos atributos. Use-a apenas para conhecer o fluxo."
  },
  {
    question: "O desenho do perímetro vale como levantamento legal?",
    answer: "Não. O perímetro é uma referência operacional cadastrada pelo usuário. Não substitui levantamento topográfico, certificação fundiária ou documento oficial."
  },
  {
    question: "NDVI e NDWI indicam doença, produtividade ou seca?",
    answer: "Não diretamente. Eles são sinais de observação para orientar conferência em campo. Produtividade, sanidade e regularização ambiental exigem avaliação própria."
  },
  {
    question: "O que fazer quando uma sugestão automática estiver errada?",
    answer: "Abra a categoria correspondente, edite a geometria ou corrija a classificação e salve como correção. Se não servir, rejeite a sugestão para manter o inventário limpo."
  },
  {
    question: "Como transformar o relatório em PDF?",
    answer: "Gere o relatório em HTML e, no navegador, escolha Imprimir > Salvar como PDF. O GeoJSON continua disponível para uso em outros sistemas GIS."
  }
];

export default function HelpPage() {
  return (
    <main className="help-page stack">
      <section className="card stack help-hero">
        <p className="eyebrow">Ajuda</p>
        <h1>Como usar o AgroDigital Twin</h1>
        <p className="muted">
          Um caminho curto do primeiro perímetro ao relatório: desenhe, cadastre o que existe,
          revise as observações e exporte quando precisar.
        </p>
        <div className="action-row">
          <Link className="button primary" to="/propriedades">Minhas propriedades</Link>
          <Link className="button" to="/sistema">Conhecer o sistema</Link>
          <Link className="button" to="/#como-funciona">Como funciona</Link>
        </div>
      </section>

      <section className="stack" aria-labelledby="help-steps-title">
        <h2 id="help-steps-title">Passo a passo</h2>
        <div className="help-grid">
          {steps.map((step) => (
            <article className="card stack help-card" key={step.title}>
              <h3>{step.title}</h3>
              <p className="muted">{step.text}</p>
              <Link className="text-link" to={step.to}>{step.action}</Link>
            </article>
          ))}
        </div>
      </section>

      <section className="card stack" aria-labelledby="help-faq-title">
        <h2 id="help-faq-title">Perguntas frequentes</h2>
        <div className="help-faq">
          {questions.map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <p className="muted">{item.answer}</p>
            </details>
          ))}
        </div>
        <p className="muted">
          Leia também <Link to="/#dados">dados e limites</Link> para saber o que cada fonte
          consegue — e não consegue — afirmar.
        </p>
      </section>
    </main>
  );
}
