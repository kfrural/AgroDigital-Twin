# AgroDigital Twin Web

Interface web do AgroDigital Twin para entrar, escolher propriedades em uma galeria, abrir o mapa ou o desenho técnico e manter metadados, perímetros e indicadores de terreno. Não há dados simulados na home: propriedades e medidas vêm da API.

## Stack

- React 18
- TypeScript
- Vite
- MapLibre GL JS
- TanStack Query
- Zod
- Vitest

## Scripts

- `npm run dev` — Vite dev server em `http://localhost:3002`, com `strictPort: true`
- `npm run build`
- `npm test`
- `npm run lint`
- `npm run typecheck`

O dev server encaminha `/api` para `API_PROXY_TARGET`, cujo padrão é `http://localhost:18100`. A aplicação servida pelo Compose não usa esse dev server: `make dev-up` constrói o bundle e o serve em nginx. Alterações no código exigem rebuild da imagem; não há hot reload no Compose.

## Como a aplicação é servida

| Forma | Endereço | Comportamento |
|---|---|---|
| `npm run dev` | `http://localhost:3002` | Vite com proxy `/api` para a API local |
| `make dev-up` | `http://localhost:8081` | Build real da web em nginx, com fallback de SPA |
| `make dev-up` | `http://localhost:8080` | Build real da web através do proxy nginx |

O padrão `VITE_API_BASE_URL=/api/v1` mantém as chamadas na mesma origem do documento HTML: o nginx do Compose e o Vite dev server encaminham `/api` para a API. Assim não é necessário CORS para o uso local da interface.

## Variáveis de ambiente

| Variável | Padrão | Uso |
|---|---|---|
| `VITE_API_BASE_URL` | `/api/v1` | Base da API no cliente; o Compose passa o valor como build arg |
| `VITE_MAP_STYLE_URL` | vazio | Estilo MapLibre externo; sem valor, o mapa usa fallback raster OSM |
| `VITE_MAP_API_KEY` | vazio | Chave substituída no estilo externo, quando aplicável |
| `VITE_GEOCODER_URL` | `https://nominatim.openstreetmap.org/search` | Endpoint opcional da busca de localização |
| `VITE_SATELLITE_TILE_URL` | URL pública da Esri | Fonte dos tiles da base de satélite |
| `API_PROXY_TARGET` | `http://localhost:18100` | Destino do proxy `/api` do Vite dev server; não entra no build do Compose |

Todas as variáveis `VITE_*` são incorporadas ao bundle público durante o build. Não informar nelas segredo, token de API nem chave real de mapa: qualquer valor presente no bundle pode ser lido pelo navegador. Use apenas valores públicos ou placeholders.

## Autenticação e propriedades

O login envia `username` e `password` como formulário para `POST /auth/token` e guarda o `access_token` em `sessionStorage` sob `agrodigital.token`. As chamadas autenticadas usam `Authorization: Bearer <token>`. Em resposta `401`, o token é removido e a interface oferece caminho para `/login`. O cadastro em `/cadastro` envia nome, e-mail e senha para `POST /auth/register`, redireciona para `/login?registered=1` após sucesso e não guarda token; credenciais de exemplo em documentação são apenas placeholders.

`GET /properties` responde um array simples, com filtros `name`, `municipality`, `state` e `size_class`. A UI fixa `limit=100` e não expõe `offset`; contagem e área total exibidas correspondem à página carregada e não ao acervo completo. O detalhe é carregado por id, `PATCH` atualiza metadados e `PUT /properties/{id}/geometry` atualiza o perímetro.

No cadastro e na edição de vértices, a geometria é enviada como `Polygon` em SRID 4326. Área em hectares e perímetro em metros são exibidos exatamente como calculados pela API, nunca recalculados no navegador. A exclusão é física, restrita ao `owner_id` e exige confirmação em duas etapas. Erros de carregamento, formulário e mutation são exibidos em um alerta por página, com opção de nova tentativa quando aplicável.

`inferences` reais da API podem aparecer na ficha de detalhe com origem, data, método, confiança quando aplicável e estado de validação. São observações rastreáveis: não afirmam diagnóstico, produtividade, rutina sanitária nem regularização ambiental ou fundiária. Sugestões, alertas e camadas temáticas simuladas não aparecem na interface.

## Jornada pública, vitrine e pré-registro

Para visitantes sem sessão, `/` mostra a landing comercial, com o mapa satelital da propriedade simulada, links âncora para “Como funciona” e “Dados e limites”, e os CTAs “Quero acesso antecipado” e “Conheça o sistema”. A página pública `/sistema` apresenta os 24 módulos em texto corrido, com índice de âncoras e seções explicativas; imagens PNG são capturas reais da interface com dados de demonstração e imagens SVG são exemplos visuais simulados, sempre identificados por selo, legenda e limites de uso. O header público é único, mantém o item ativo e vira um menu overlay abaixo de 860 px.

`/pre-registro` é uma rota pública que envia nome, e-mail, telefone/WhatsApp e confirmação de contato para `POST /api/v1/prospects`. Não cria usuário, não guarda token e não altera a sessão; `/cadastro` e `/login` permanecem como fluxo real de conta. E-mail repetido retorna `409` e aparece como alerta no formulário. Login, cadastro e pré-registro validam campo a campo com mensagens inline; o erro global de envio usa `role="alert"`. Rotas privadas são protegidas por `RequireAuth` e redirecionam para `/login?next=<destino>`; rotas inexistentes mostram a página 404.

Para regenerar as capturas, execute `python3 scripts/capture_showcase.py` na raiz do repositório. O script sobe o Vite em `127.0.0.1:4173`, intercepta `/api/v1/*` com `scripts/showcase_fixtures.py`, bloqueia tiles externos e salva os PNGs em `apps/web/public/showcase/`. Os SVGs de módulos ainda não implementados são gerados por `python3 scripts/generate_showcase_placeholders.py`. É necessário ter Playwright e um Chromium disponível; `CHROME_PATH` pode apontar para outro executável.

## Base de satélite

O controle `Ruas`/`Satélite` alterna a base do mapa sem recriar a instância do MapLibre nem alterar overlays. Por padrão, os tiles vêm da Esri; `VITE_SATELLITE_TILE_URL` permite trocar o provedor. A imagem é apenas uma camada de observação: não substitui conferência em campo nem diagnóstico.

## Busca de localização

A busca usa o Nominatim do OpenStreetMap por padrão, limitada ao Brasil e ao idioma português. A consulta acontece apenas ao enviar o formulário, com intervalo mínimo de um segundo, e a fonte é identificada na interface. `VITE_GEOCODER_URL` permite trocar o endpoint. Os resultados servem apenas para navegar no mapa: não definem o perímetro nem substituem a conferência do produtor.

## Galeria, workspace e terreno

A rota `/` autenticada exibe a galeria `PropertyGalleryPage`: filtros, resumo de contagem e área, cards de propriedade e um card final para `/propriedades/nova`. Cada card abre `/propriedades/:id`, o workspace com abas `Mapa` e `Desenho` controladas por `?view=mapa` ou `?view=desenho`. A rota antiga `/propriedades/:id/detalhe` redireciona para `?view=desenho`. O cadastro de uma nova propriedade exige ao menos três vértices e abre o workspace da propriedade criada.

O workspace compartilha os mesmos dados entre as abas. O painel `TerrainPanel` consulta `GET /properties/{id}/terrain` e exibe topografia, contagem de feições de vegetação e água, fontes, limitações e aviso de snapshot antigo. As chips `Vegetação` e `Água` controlam as camadas GeoJSON do mapa. Estados `ok`, `partial` e `unavailable` são explícitos: quando não há dado, nenhum valor é estimado.

As fontes públicas são Open-Meteo Elevation para amostragem de elevação e OpenStreetMap via Overpass para vegetação e água. A API configura `TERRAIN_ELEVATION_URL`, `TERRAIN_OVERPASS_URL`, `TERRAIN_HTTP_TIMEOUT_SECONDS` e `TERRAIN_CACHE_HOURS`; o cache padrão é de 24 horas. Cobertura ausente no OpenStreetMap não indica ausência real da feição, e os indicadores são apenas observação.

## Visor técnico e exportação GeoJSON

A aba `Desenho` do workspace (`PropertyDrawingView`, rota antiga `/propriedades/:id/detalhe` redirecionada) exibe o componente SVG `PropertyDrawingViewer`, projetando as geometrias da propriedade e dos elementos territoriais em plano métrico local para permitir ampliação livre entre `0,1×` e `20.000×` sem depender de tiles.

- Controles disponíveis: botões `+`, `−`, `Enquadrar`, alternância de rótulos, filtros por categoria, barra de escala dinâmica, grade métrica adaptativa, clique duplo para ampliar, arraste para mover e atalhos de teclado (`+`/`−`, setas, `0` e `Esc`).
- Área em hectares e perímetro em metros exibidos na ficha continuam vindo exclusivamente do servidor; a projeção local do visor serve apenas ao desenho técnico.
- O mapa principal (`MapCanvas`) também renderiza os elementos cadastrados com cor por categoria, legenda e inspeção rápida ao clicar.
- O botão **Baixar GeoJSON** (disponível na ficha da propriedade e no visor) baixa a `FeatureCollection` RFC 7946 em SRID 4326 diretamente de `GET /properties/{id}/geojson`, incluindo origem, data de observação, método, confiança, estado de validação e marcação explícita para registros simulados.
