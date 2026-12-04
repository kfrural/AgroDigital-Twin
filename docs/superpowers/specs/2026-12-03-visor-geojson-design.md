# Design: Visor de desenho da propriedade e exportação GeoJSON

- Data: 2026-12-03
- Issues: nova issue AGD-058 (entrada em `docs/project/issues.csv` antes do cartão)
- Branch prevista: `feature/AGD-058-visor-geojson`
- Base: `developer`

## Intenção e por quê

O produtor precisa ver a propriedade desenhada com um nível de detalhe que o mapa base não alcança: ampliar bastante, reconhecer casa, curral, lago e lavoura posicionados dentro do perímetro e conferir metadados de origem/data/método/confiança/validação de cada coisa. Além disso, o projeto é orientado a dados: o produtor (ou quem ele autorizar) deve conseguir baixar o conjunto completo em GeoJSON padronizado para usar em QGIS, planilha ou outro sistema.

Hoje: a API já guarda tudo em PostGIS (SRID 4326) e já devolve geometrias como GeoJSON dentro do JSON, mas (a) não há endpoint de exportação com download, (b) elementos existentes não são desenhados no mapa, e (c) não existe visor com zoom livre além do mapa — o `SurveySheet.tsx` é um SVG fixo ilustrativo sem dados reais.

## Metas

1. Visor de desenho da propriedade em SVG puro, alimentado pelos dados reais (perímetro + elementos), com zoom livre muito além do limite do mapa.
2. Elementos existentes desenhados no mapa atual (`MapCanvas`), por categoria, com legenda.
3. Endpoint de exportação `GET /properties/{id}/geojson` devolvendo `FeatureCollection` completa (propriedade + elementos + metadados) como arquivo para download.
4. Botão de download no frontend a partir do visor e da página da propriedade.
5. Testes de API, testes de componente e verificação visual nas larguras já usadas (360/768/1024/1440).

## Não metas

- Edição de geometria no visor (edição continua no mapa existente).
- Importação de GeoJSON/KML (é a AGD-024, backlog V2).
- Geração de COG/GeoParquet ou mudanças nos pipelines.
- Basemap (ruas/satélite) dentro do visor — ele é um desenho técnico, não um mapa.
- Novo endpoint de indicadores/alertas.

## Anti-metas

- Nenhuma dependência nova (nada de Leaflet, turf, d3, pyproj no frontend).
- Nada de diagnóstico, produtividade ou afirmação de regularização derivada do desenho.
- Sem dados fake no visor: tudo vem da API; dados simulados seguem identificados como simulados.
- Sem comentários no código; identificadores em inglês; textos de interface em pt-BR.

## Restrições

- Geometrias canônicas em SRID 4326; área/perímetro continuam calculados no servidor (ADR 0002).
- GeoJSON de exportação conforme RFC 7946 (WGS84, `FeatureCollection`).
- Elementos sempre contidos na propriedade (regra já existente em `routers/elements.py:102-106`).
- Toda sugestão/observação carrega origem, data, método, confiança quando aplicável e estado de validação — o export e o visor expõem esses campos.
- Fluxo Git do AGENTS.md: issue em `issues.csv` → cartão → branch a partir de `developer` → PR para `developer`; nada de push sem pedido.

## Abordagens consideradas

1. **Visor SVG puro + export na API (escolhida — A + C).** O desenho é um SVG com coordenadas projetadas em plano local (metros), pan/zoom por `viewBox`/escala, sem tiles e sem dependência. Zoom é ilimitado de verdade e funciona offline. A exportação sai da API, que é a fonte canônica dos dados.
2. **Segunda instância do MapLibre na propriedade (descartada — B).** Continua presa a tiles: em zoom muito alto os tiles deixam de servir, que é exatamente o problema relatado. Reaproveita o motor, mas não resolve o objetivo.
3. **Export só no frontend montando o JSON já carregado (descartada).** Duplica lógica de montagem, corre o risco de divergir do que a API considera canônico e não aproveita os metadados de `data_sources` que só a API junta.

## Decisões adotadas

- **Onde o visor abre:** rota própria de tela cheia `/propriedades/:id/detalhe`, linkado da página da propriedade ("Ver desenho detalhado"). Tela cheia dá espaço máximo ao zoom; painel sobre o mapa competiria com o próprio mapa. (Decisão do builder, aceita como padrão pelo usuário: "da melhor forma possível".)
- **Projeção no visor:** o frontend projeta lon/lat para plano local em metros usando a escala `cos(lat_centro)` (aproximação equirretangular local). Precisão suficiente para desenho de uma propriedade; área/perímetro exibidos vêm sempre do servidor. O GeoJSON exportado permanece em 4326.
- **Zoom do visor:** roda do mouse centralizada no cursor, botões +/−, botão "enquadrar" (fit-to-bounds), teclado (+/−/setas), escala entre 0,1× e 20000×. Respeita `prefers-reduced-motion`.
- **Camada de elementos no mapa:** nova prop `elements` em `MapCanvas`, nova source `elements` GeoJSON; pontos viram círculos, polígonos viram fill+linha; cor por categoria; popup/tooltip com nome e estado de validação. Nenhum elemento é editável por aí — edição continua na `ElementCategoryPage`.
- **Export:** `GET /properties/{id}/geojson` no router de propriedades, autenticada como as demais rotas de propriedade, `media_type="application/geo+json"`, `Content-Disposition: attachment; filename="propriedade-<slug>-<aaaa-mm-dd>.geojson"`. Monta `FeatureCollection` com: 1 Feature da propriedade (props: `id`, `name`, `municipality`, `state`, `activities`, `area_ha`, `perimeter_m`, `geometry_source`, `validation_status`, `created_at`) + 1 Feature por `TerritoryElement` da propriedade (props: `id`, `category`, `name`, `source` (id/tipo/licença da fonte quando existir), `observed_at`, `detection_method`, `confidence`, `validation_status`, `attributes`). Inferences (`municipality_inference` etc.) entram marcadas com `attributes.simulated`/`inferred_at` como já são, sem tratamento especial. Sem migração de banco.
- **Download no frontend:** botão "Baixar GeoJSON" que faz `fetch` autenticado e `URL.createObjectURL` + `<a download>`; no visor e na página da propriedade.
- **Dados do visor:** carrega propriedade + elementos via hooks React Query já existentes (`useProperty` + hook de elementos da categoria, agregado); sem endpoint novo além do export.

## O que fica para o builder

- Implementar rota/endpoint, componente do visor (`PropertyDrawingViewer`), página `PropertyDetailPage`, camada de elementos em `MapCanvas`, botões de download e testes.
- Escrever entrada AGD-058 em `docs/project/issues.csv` e cartão no board antes de codar (AGENTS.md §6).
- Cobertura mínima: pytest do endpoint (200 + estrutura da FeatureCollection, 401, 404), vitest do visor (renderiza perímetro e elementos, zoom enquadra, download dispara), teste da camada de elementos no `MapCanvas.test.tsx`.
- Verificação obrigatória antes de dizer "pronto": `make lint`, `make typecheck`, `make test`, `docker compose config -q`, e no frontend `lint`/`typecheck`/`test`/`build` + auditoria visual 360/768/1024/1440.
- Atualizar `docs/README.md`, plano em `docs/superpowers/plans/` e README do frontend.
