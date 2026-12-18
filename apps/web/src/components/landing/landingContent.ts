export interface ShowcasePanel {
  id: string;
  tab: string;
  image: string;
  imageExt?: "png" | "svg";
  alt: string;
  caption: string;
  note: string;
}

export const showcasePanels: ShowcasePanel[] = [
  {
    id: "perimetro",
    tab: "Perímetro e base satélite",
    image: "perimetro",
    alt: "Mapa em base satélite com o perímetro da propriedade simulada demarcado em destaque",
    caption: "Perímetro demarcado sobre imagem de satélite, com área e perímetro calculados.",
    note: "A captura mostra o perímetro demarcado sobre imagem de satélite do território, não sobre ruas. Na ferramenta de desenho, você marca os vértices, o sistema fecha o polígono e calcula área em hectares e perímetro em metros em projeção métrica."
  },
  {
    id: "mapa3d",
    tab: "Mapa 3D",
    image: "mapa3d",
    imageExt: "svg",
    alt: "Visualização 3D da propriedade com relevo, edifícios e camadas de uso do solo",
    caption: "Mapa 3D navegável com relevo exagerado, prédios extrudados e camadas sobrepostas.",
    note: "Visualização elaborada do relevo: curvas de nível, perfil de elevação e exagero vertical 2,5× para leitura da declividade. Navegação por mouse e teclado."
  },
  {
    id: "demarcacao",
    tab: "Demarcação",
    image: "demarcacao",
    imageExt: "svg",
    alt: "Ferramentas de demarcação: vértices, snapping, medidas, divisão automática de glebas",
    caption: "Editor de vértices com snap a feições, divisão por área e exportação de memorial.",
    note: "Malha de referência, divisão em talhões, vértice ativo com coordenada, cotas e painel de geometria (área, perímetro, validação e SRID). O exemplo usa snap a vértices e bordas."
  },
  {
    id: "talhoes",
    tab: "Talhões",
    image: "talhoes",
    imageExt: "svg",
    alt: "Controle por talhão: culturas, ciclos, insumos, colheitas e produtividade por área",
    caption: "Gestão de talhões com safras, rotação, aplicação de insumos e histórico de produtividade.",
    note: "Cada talhão guarda cultura, variedade, datas, insumos e colheita; relatório por safra."
  },
  {
    id: "hidrica",
    tab: "Recursos Hídricos",
    image: "hidrica",
    imageExt: "svg",
    alt: "Mapeamento de nascentes, açudes, rios, pivôs, irrigação e outorgas",
    caption: "Inventário hídrico: nascentes, barragens, cursos d'água, pivôs e pontos de captação.",
    note: "Cada feição registra tipo, vazão estimada, outorga, qualidade e data de verificação."
  },
  {
    id: "estoque",
    tab: "Estoque & Insumos",
    image: "estoque",
    imageExt: "svg",
    alt: "Controle de estoque de insumos: sementes, fertilizantes, defensivos, combustíveis",
    caption: "Almoxarifado rural com entradas, saídas, lotes, validades e alertas de reposição.",
    note: "Rastreabilidade por lote, nota fiscal, fornecedor; integração com planejamento de safra."
  },
  {
    id: "piquetes",
    tab: "Piquetes & Pastagem",
    image: "piquetes",
    imageExt: "svg",
    alt: "Divisão de pastagem em piquetes, rodízio, lotação, descanso e capacidade de suporte",
    caption: "Planejamento de rodízio: piquetes, dias de pastejo/descanso, UF, lotação e capacidade.",
    note: "Cálculo de capacidade de suporte por estação; alerta de superlotação e subutilização."
  },
  {
    id: "construcoes",
    tab: "Construções",
    image: "construcoes",
    imageExt: "svg",
    alt: "Cadastro de benfeitorias: sede, galpões, currais, silos, cercas, estradas, energia",
    caption: "Inventário de infraestrutura: construções, cercas lineares, redes elétricas e vias internas.",
    note: "Cada item com tipo, área, ano, material, estado de conservação e responsável técnico."
  },
  {
    id: "manejo",
    tab: "Manejo Animal",
    image: "manejo",
    imageExt: "svg",
    alt: "Controle de rebanho: categorias, sanidade, vacinação, pesagens, reprodução, abate",
    caption: "Gestão zootécnica: lotes, protocolo sanitário, calendario vacinal, pesadas e IATF.",
    note: "Alertas de vacina, prenhez, desmama e abate; relatório sanitário para auditoria."
  },
  {
    id: "planejamento",
    tab: "Planejamento Safra",
    image: "planejamento",
    imageExt: "svg",
    alt: "Planejamento agrícola: janelas de plantio, sucessão, rotação, custos e receita projetada",
    caption: "Cronograma safra: janelas, sucessão de culturas, estimativa de custos e receita por talhão.",
    note: "Integração com estoque, máquinas e clima; cenários otimista/realista/conservador."
  },
  {
    id: "financeiro",
    tab: "Financeiro",
    image: "financeiro",
    imageExt: "svg",
    alt: "Centro de custos, fluxo de caixa, DRE por talhão/atividade, indicadores econômicos",
    caption: "Gestão financeira rural: centros de custo, fluxo de caixa, DRE por atividade e indicadores.",
    note: "Rateio automático por área; EBITDA por talhão; ponto de equilíbrio e sensibilidade."
  },
  {
    id: "maquinas",
    tab: "Máquinas & Operações",
    image: "maquinas",
    imageExt: "svg",
    alt: "Frota, telemetria, manutenção, consumo, eficiência operacional e logística de campo",
    caption: "Frota agrícola: telemetria, horas trabalhadas, consumo, manutenção preventiva e logística.",
    note: "Integração com fabricantes (ISOBUS/J1939); alertas de revisão; custo por hectare operado."
  },
  {
    id: "clima",
    tab: "Clima & Alertas",
    image: "clima",
    imageExt: "svg",
    alt: "Monitoramento climático: chuva, temperatura, umidade, vento, alertas de geada/seca/chuva forte",
    caption: "Estação virtual + dados de grade: histórico, previsão 15 dias, alertas por limiar configurável.",
    note: "Fonte: INMET, NASA POWER, modelos locais; alerta por WhatsApp/e-mail para eventos críticos."
  },
  {
    id: "satelite",
    tab: "Satélite & NDVI",
    image: "satelite",
    imageExt: "svg",
    alt: "Séries temporais NDVI/EVI/NDWI, detecção de anomalia, zoneamento de manejo, colheita",
    caption: "Análise de satélite: NDVI/EVI/NDWI por talhão, séries históricas, zoneamento e anomalias.",
    note: "Sentinel-2 (10m, 5 dias); máscara de nuvem; composição mensal; comparativo ano a ano."
  },
  {
    id: "solo",
    tab: "Solo & Fertilidade",
    image: "solo",
    imageExt: "svg",
    alt: "Amostragem de solo, mapas de fertilidade, recomendação de calagem/adubação por zona",
    caption: "Mapas de fertilidade por grade/zoneamento: pH, P, K, Ca, Mg, CTC, V%, MO e recomendação.",
    note: "Grade geo-referenciada; interpolação por krigagem; prescrição de taxa variada (VRT)."
  },
  {
    id: "relatorios",
    tab: "Relatórios Técnicos",
    image: "relatorios",
    imageExt: "svg",
    alt: "Relatórios automatizados: CAR, laudo técnico, demonstração ambiental, inventário florestal",
    caption: "Gerador de relatórios: CAR, inventário florestal, laudo pericial, demonstração ambiental.",
    note: "Modelos parametrizados; assinatura digital; exportação PDF/Word; numeração controlada."
  },
  {
    id: "mobile",
    tab: "App Móvel (Campo)",
    image: "mobile",
    imageExt: "svg",
    alt: "App offline para coleta em campo: pontos, fotos, formulários, navegação GPS, sincronização",
    caption: "App de campo offline: GPS, fotos georreferenciadas, formulários dinâmicos, sincronização automática.",
    note: "Funciona sem internet; MBTiles offline; formulários com lógica condicional; anexos de voz/foto."
  },
  {
    id: "dashboard",
    tab: "Dashboard Executivo",
    image: "dashboard",
    imageExt: "svg",
    alt: "Visão consolidada multi-propriedades: KPIs, alertas, safras, financeiro, compliance",
    caption: "Dashboard multi-fazenda: KPIs agregados, safras, financeiro, compliance ambiental e alertas.",
    note: "Visão por grupo/holding; drill-down por fazenda/talhão; exportação para conselho/gestores."
  },
  {
    id: "integracao",
    tab: "Integrações",
    image: "integracao",
    imageExt: "svg",
    alt: "APIs, webhooks, ERP, contabilidade, marketplaces, certificadoras, órgãos públicos",
    caption: "Ecossistema conectado: ERP (SAP/TOTVS), contabilidade, NF-e, CAR/SICAR, certificadoras, marketplaces.",
    note: "API REST + webhooks; OAuth2; sincronização bidirecional; logs de auditoria completos."
  },
  {
    id: "desenho",
    tab: "Desenho Técnico",
    image: "desenho",
    alt: "Captura do desenho técnico da propriedade simulada com escala e rótulos",
    caption: "Desenho técnico da propriedade simulada com escala e rótulos.",
    note: "A leitura da propriedade sai do mapa e vira folha para impressão."
  },
  {
    id: "camadas",
    tab: "Camadas Base",
    image: "camadas",
    alt: "Captura do mapa da propriedade simulada com camadas de vegetação e água",
    caption: "Mapa da propriedade simulada com fundo de ruas, vegetação e água.",
    note: "A base de ruas serve apenas de referência; demais camadas são observações com fonte e data e não substituem vistoria."
  },
  {
    id: "analise",
    tab: "Análise",
    image: "analise",
    alt: "Captura do painel de análise da propriedade simulada com comparação e relatório",
    caption: "Painel de análise da propriedade simulada com comparação e relatório.",
    note: "Números e comparações servem de apoio; a conclusão é do responsável técnico."
  },
  {
    id: "observacoes",
    tab: "Observações",
    image: "observacoes",
    alt: "Captura da lista de observações simuladas com data, método e validação",
    caption: "Lista de observações simuladas com data, método e validação.",
    note: "NDVI, NDWI e clima são sinais de observação, nunca diagnóstico."
  },
  {
    id: "exportacao",
    tab: "Exportação",
    image: "exportacao",
    alt: "Captura da ação de exportação GeoJSON na propriedade simulada",
    caption: "Ação de exportação GeoJSON na propriedade simulada.",
    note: "O dado sai da plataforma com coordenadas e atributos para outro sistema."
  }
];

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
  ["Imagem de satélite (Esri/World Imagery)", "Base visual do território usada nas capturas e leitura de contexto rural."],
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
  "A precisão final depende da qualidade do desenho, da fonte e da data de cada camada.",
  "Os exemplos desta vitrine usam uma propriedade simulada e identificada como demonstração."
];
