# Vitrine e jornada pública — Implementation Plan

**Issue:** AGD-073  
**Branch de trabalho:** `feat/sistema-page-showcase` (local, a partir de `developer`)  
**Status:** implementado; aguardando revisão e PR

**Goal:** transformar a landing em uma vitrine comercial objetiva e oferecer uma página pública própria em `/sistema`, onde cada módulo é explicado com captura real ou exemplo visual explicitamente simulado. Corrigir os problemas de jornada encontrados em auditoria: rota 404 em branco, acesso anônimo a páginas privadas, erros genéricos em formulários, header/CTA inconsistentes e navegação mobile sem estado ativo.

**Decisão adotada para este scaffold:** a vitrine deixou de ser uma aba dentro da landing e passou a ser uma rota pública autônoma com texto corrido e índice âncora. Motivo: a auditoria mostrou que o formato de abas escondia a maior parte do produto e dificultava a leitura em telas pequenas.

**Decisão adotada para este scaffold:** módulos ainda não implementados no produto são apresentados como exemplos visuais simulados em SVG; módulos existentes usam capturas reais da interface alimentadas por fixtures de demonstração. Motivo: manter a promessa visual sem afirmar funcionalidade que não existe.

**Decisão adotada para este scaffold:** o CTA principal unificado é “Quero acesso antecipado”; “Pré-registro” continua apenas como nome do formulário e da rota `/pre-registro`. Motivo: eliminar a ambiguidade entre “Pré registro”, “Criar conta” e “Conheça o sistema” observada no header.

## Task 1: Página pública `/sistema`

- [x] **Step 1:** criar `apps/web/src/pages/SystemPage.tsx` com texto corrido, índice agrupado por território, produção e operação, planejamento/leitura e entrega, e uma seção por módulo.
- [x] **Step 2:** usar `showcasePanels` como única fonte de dados dos 24 módulos, com `moduleStatus` derivado de `imageExt`: PNG é captura real com dados de demonstração; SVG é exemplo simulado.
- [x] **Step 3:** incluir selo por imagem, legenda, nota explicativa e `<details>` de limites de uso em cada módulo.
- [x] **Step 4:** registrar rota pública `/sistema` em `App.tsx` e teste de renderização em `SystemPage.test.tsx`.

## Task 2: Landing reformulada

- [x] **Step 1:** substituir `LandingShowcase` por `LandingProof`, com uma única imagem grande de abertura: mapa em base satélite, perímetro demarcado e cenário rural.
- [x] **Step 2:** alinhar `LandingHero`, `LandingCta`, `LandingDataLimits` e o conteúdo de `landingContent.ts` ao mesmo vocabulário de CTA, fontes e limites.
- [x] **Step 3:** manter `id="como-funciona"` e `id="dados"` para os links do header e atualizar os testes de landing.

## Task 3: Capturas e placeholders

- [x] **Step 1:** ajustar `scripts/showcase_fixtures.py` para uma propriedade simulada em Luís Eduardo Magalhães/BA, com lavoura e pecuária, sem produtor real.
- [x] **Step 2:** ajustar `scripts/capture_showcase.py` para esperar o mapa carregar antes de alternar a base: `perimetro.png` fica em satélite e `camadas.png` em ruas, evitando capturas duplicadas.
- [x] **Step 3:** reescrever `scripts/generate_showcase_placeholders.py` e regenerar os 17 SVGs com painéis preenchidos,diferenciação nos módulos 3D, demarcação e dashboard.
- [x] **Step 4:** registrar explicitamente no texto de cada painel quando o conteúdo é simulação e quando é captura real com dados de demonstração.

## Task 4: Correções de jornada e acessibilidade

- [x] **Step 1:** criar `NotFoundPage.tsx` e rota `*` para rotas inexistentes, com caminhos de volta para `/` e `/sistema`.
- [x] **Step 2:** criar `RequireAuth.tsx` e envolver as rotas privadas; visitantes são redirecionados para `/login?next=<rota>` e o login retorna ao destino após autenticação.
- [x] **Step 3:** usar `PublicShell` com link “Pular para o conteúdo” (`#conteudo-principal`) e header único com navegação ativa via `NavLink`.
- [x] **Step 4:** transformar o menu público em overlay responsivo abaixo de 860 px, com `aria-expanded`, `aria-controls` e fechamento ao navegar.
- [x] **Step 5:** trocar o campo de login de “Usuário” para “E-mail”, adicionar validação campo a campo e mensagens claras em login, cadastro e pré-registro; manter `role="alert"` apenas no erro global de envio.
- [x] **Step 6:** adicionar estilos em `app.css` para foco visível, `.skip-link`, `.is-active`, `.field-error`, `.field-hint`, `.preregister-points`, `.not-found-page` e índice do sistema.

## Task 5: Testes

- [x] **Step 1:** atualizar `App.test.tsx`, `LandingPage.test.tsx`, `SystemPage.test.tsx`, `LoginPage.test.tsx`, `RegisterPage.test.tsx` e `PreRegistrationPage.test.tsx` para os novos rótulos e mensagens.
- [x] **Step 2:** criar `RequireAuth.test.tsx` cobrindo redirect com `next` e acesso autenticado.
- [x] **Step 3:** criar `NotFoundPage.test.tsx` cobrindo título e links de recuperação.
- [x] **Step 4:** validar em Playwright `/`, `/sistema`, `/pre-registro`, `/login`, `/cadastro`, `/nao-existe` e `/propriedades` deslogado, em desktop e mobile, com menu, âncoras, `<details>` e erros inline.

## Task 6: Verificação e documentação

- [x] **Step 1:** `npm --prefix apps/web run lint`, `typecheck`, `test` (161 testes) e `build`.
- [x] **Step 2:** `make lint`, `make typecheck`, `make test` (46 passed, 4 skipped) e `docker compose --env-file .env -f infra/docker-compose.yml config -q`.
- [x] **Step 3:** atualizar `docs/product/visao-geral.md` e `apps/web/README.md` para a nova jornada pública.
- [x] **Step 4:** criar issue AGD-073 no CSV e no Project, com os quatro campos, e mover o cartão para `Em Andamento`. A issue não existia no CSV quando o trabalho começou; o cartão foi registrado e movido ao final desta rodada.

## Pendências

- Não há commit, push, PR ou merge nesta branch; o usuário não pediu integração.
- `scripts/agent-review.py` e `scripts/agent-test.py` não foram executados nesta rodada.
- Avisos pré-existentes permanecem: chunk do bundle acima de 500 kB, variáveis Airflow em `docker compose config` e depreciação de `opentelemetry._logs` nos testes Python.
