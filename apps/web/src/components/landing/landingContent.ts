export const capabilities = [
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

export const steps = [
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

export const audiences = [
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

export const sources = [
  ["Desenho no mapa", "Perímetro e elementos informados por quem cadastra a propriedade."],
  ["OpenStreetMap / Overpass", "Vias, água e referências de uso do solo quando existem na base pública."],
  ["Elevação (modelo digital)", "Amostras de altitude para leitura topográfica e apoio ao desenho do terreno."],
  ["Sentinel-2", "Índices NDVI e NDWI quando houver cena processada para a área e para a data."],
  ["Clima", "Precipitação e temperatura registradas como observação, com fonte e período."],
  ["IBGE / INCRA", "Município e módulo fiscal para contexto cadastral e territorial."]
];

export const limits = [
  "Não substitui levantamento topográfico, georreferenciamento legal, CAR, memorial descritivo ou laudo.",
  "NDVI e NDWI são sinais de observação; não identificam causa sem verificação em campo.",
  "Alertas indicam atenção. A decisão técnica continua dependendo de contexto e vistoria.",
  "A precisão final depende da qualidade do desenho, da fonte e da data de cada camada."
];
