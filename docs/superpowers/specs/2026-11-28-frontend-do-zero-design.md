# Refazer frontend do zero — design

> Decisão adotada para este scaffold: reconstruir a interface web mantendo React + TypeScript + Vite + MapLibre e o contrato existente da API, mas substituindo a estrutura visual, os fluxos e a forma de servir o build. Justificativa: o container `web` atual entrega apenas um HTML estático, a interface existente mistura dados simulados com dados reais e há estados que passam a sensação de aplicação quebrada.

## Intenção

O usuário precisa abrir `make dev-up` e ver a aplicação real, não um placeholder. A interface deve permitir entrar, encontrar propriedades, entendê-las no mapa e alterá-las sem depender de dados inventados. A reconstrução precisa preservar o que a AGD-051 entregou na API, mas não precisa preservar a implementação visual anterior.

## Público e trabalho principal

Público: equipe de campo e analistas que cadastram e revisam propriedades em Minas Gerais. Trabalho principal: localizar uma propriedade no mapa, conferir área/perímetro calculados pela API e manter metadados e perímetro atualizados.

## Objetivos

- Servir a aplicação React real no Compose, com build estático em nginx e fallback de SPA.
- Manter os fluxos: login com token Bearer, listagem com filtros, cadastro com polígono, detalhe, edição de metadados, edição de vértices e exclusão com confirmação.
- Usar exclusivamente dados da API para propriedades e medidas; remover sugestões, alertas e camadas simuladas da interface principal.
- Tornar o erro legível: 401 leva ao login; falha de rede diz o que aconteceu e oferece nova tentativa; estado vazio convida ao cadastro.
- Criar uma identidade visual própria, funcional em desktop e mobile, com foco de teclado visível e movimento reduzido respeitado.

## Não objetivos

- Não alterar contrato da API, modelos, migrações ou regras de cálculo da AGD-051.
- Não introduzir Spark, Sedona, modelos de IA complexos ou sensores físicos.
- Não afirmar diagnóstico, produtividade, rutina sanitária ou regularização ambiental.
- Não manter compatibilidade com o HTML placeholder nem com os componentes antigos que misturam mocks.
- Não criar salvamento automático, edição colaborativa ou permissões além do `owner_id` já existente.

## Anti-objetivos

- Uma tela cheia de cartões idênticos, cores genéricas de SaaS ou rótulos em caixa alta por decoração.
- Números ou alertas simulados apresentados como observação real.
- Mapa que parece funcional mas cuja camada não corresponde aos filtros ou à listagem.
- Dependência de origem externa para fontes durante o build.

## Restrições

- React 18 + TypeScript + Vite + MapLibre + TanStack Query + Zod; bibliotecas já presentes no `package.json`.
- Dev server continua na porta `3002` com `strictPort`.
- Compose publica web em `8081` e proxy nginx em `8080`, conforme `.env.example` e documentação.
- API usa prefixo `/api/v1`; login é `POST /api/v1/auth/token` com formulário `username`/`password`.
- Geometrias são SRID 4326; área e perímetro vêm calculados da API.
- Sem comentários no código; identificadores em inglês; textos de interface em português do Brasil.
- `npm run lint`, `npm run typecheck`, `npm test -- --run` e `npm run build` precisam passar.
- `docker compose -f infra/docker-compose.yml config -q` precisa passar com `--env-file`.

## Abordagens consideradas

### A. Build estático no Docker, mesmo origin via nginx — escolhida

O serviço `web` ganha estágio Node, executa `npm ci` e `npm run build`, copia `dist` para nginx e usa `try_files` para SPA. `VITE_*` entram como build args. O navegador chama `/api/v1`; nginx e o Vite dev server fazem proxy para a API. Vantagens: `make dev-up` mostra exatamente o bundle que iria para produção, sem CORS e sem depender de volume de `node_modules`. Custo: mudanças no código exigem rebuild da imagem, não hot reload.

### B. Container web com Vite dev server

O serviço `web` usaria Node, montaria `apps/web` e rodaria Vite em `3002`. Vantagens: hot reload e variáveis em tempo de execução. Custo: dependência de volume, porta diferente da atual, imagem maior e comportamento diferente de produção; não resolve o problema de servir o build real no proxy `8080`.

### C. Manter placeholder e documentar Vite separado

Custo zero de infra, mas o usuário continua vendo “Scaffold web.” após `make dev-up`. Descartada: contradiz o objetivo.

## Decisões de implementação

- `BASE_URL` passa a ser `/api/v1` por padrão; `VITE_API_BASE_URL` continua disponível para sobrescrever.
- `vite.config.ts` configura proxy `/api` para `${API_PROXY_TARGET:-http://localhost:18100}`.
- `infra/web/Dockerfile` usa multi-stage Node 20 + nginx 1.27 alpine; `infra/web/nginx.conf` faz `try_files $uri $uri/ /index.html`.
- `infra/docker-compose.yml` passa `VITE_API_BASE_URL`, `VITE_MAP_STYLE_URL`, `VITE_MAP_API_KEY` e `VITE_GEOCODER_URL` como build args do serviço `web`.
- O mapa mantém estilo raster OSM por padrão e aceita `VITE_MAP_STYLE_URL`/`VITE_MAP_API_KEY`; ausência de estilo externo nunca bloqueia o uso.
- Login usa `username` no formulário, com rótulo “Usuário”; o texto de erro distingue credenciais inválidas de falha de conexão.
- Nenhuma informação de sugestão, alerta ou camada temática aparece sem vir da API; o painel lateral mostra apenas contagem e área total derivadas da listagem carregada.

## Sistema visual

### Cor

- `ink`: `#15251F` — texto e superfícies escuras da moldura.
- `field`: `#234636` — verde de campo usado em ações primárias e faixas.
- `leaf`: `#6B9B58` — acento de confirmação e seleção.
- `paper`: `#F2F3EA` — fundo das superfícies de leitura.
- `line`: `#CBD6C7` — linhas, limites e tabelas.
- `signal`: `#C9773E` — apenas para erro e exclusão.

### Tipografia

- `IBM Plex Sans` para textos e interface.
- `IBM Plex Mono` para coordenadas, medidas, ids e datas.
- Fontes distribuídas por pacotes locais `@fontsource`, sem requisição externa no build.
- Escala: 12/14/16/20/28/40 px; peso 400 para leitura, 600 para ações e 700 apenas no título da página.

### Layout

- `AppShell`: faixa esquerda estreita com marca e navegação; área principal com cabeçalho de contexto.
- Home: mapa ocupa o centro; painel direito funciona como caderno de propriedades com busca/filtros, lista e formulário colapsável.
- Detalhe: mapa central com editor de vértices; painel direito com ficha, medidas em mono e ações de salvar/excluir.
- Login: formulário único sobre fundo com grade de levantamento e uma linha de horizonte; sem cartão decorativo redundante.
- Alinhamento à esquerda. Nada de caixa alta generalizada, metadados com ponto médio ou seta decorativa em todo link.

### Princípios

- O mapa é o herói; o painel é o caderno.
- Números são dados, não enfeite: sempre com unidade e origem implícita na API.
- Uma cor de acento por estado: verde para seleção, laranja apenas para risco.
- Movimento único: leve entrada do quadro do mapa ao carregar; sem animações em cada cartão.
- Paridade visual para teclado e toque: foco visível, alvos de 44 px, colunas que empilham no mobile.

## Respostas do builder check

- Os textos canônicos são os deste documento e do plano que o sucede. Os testes antigos são substituídos; rótulos de acessibilidade, mensagens de erro e estados de carregamento devem ser escritos a partir do novo plano, não preservados do código anterior.
- A edição de vértices preserva inclusão, remoção e arraste dos vértices existentes. Redesenhar o polígono inteiro sozinho não é suficiente.
- Os filtros da primeira versão são `name`, `municipality`, `state` e `size_class`. A UI usa `limit=100` fixo e não expõe `offset`; contagens e área total exibidas são da página carregada e devem dizer isso no texto.
- No Compose e no `.env.example`, `VITE_API_BASE_URL` passa a ser `/api/v1`. No Vite dev server, o proxy `/api` aponta para `http://localhost:18100` por padrão, configurável por `API_PROXY_TARGET`.
- `inferences` reais da API podem aparecer na ficha de detalhe quando presentes, com origem, data, método, confiança quando aplicável e estado de validação. Sugestões, alertas e camadas simuladas não aparecem.
- A busca por localização permanece, com `VITE_GEOCODER_URL` como configuração opcional e fonte sempre identificada na interface.
- Não há cadastro de usuário na UI. O fluxo começa com usuário já criado via API/seed; o guia documenta credenciais de exemplo apenas como placeholder.

## O que fica para o implementador

- Escolher nomes de funções internas e detalhes de CSS desde que os tokens e rotas acima sejam respeitados.
- Implementar formulários e estados de carregamento/erro com os textos definidos nos testes.
- Substituir os testes antigos por testes dos novos componentes e manter cobertura dos fluxos críticos.
