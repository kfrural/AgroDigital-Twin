# AGD-056 Mapa âncora Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Substituir a casca estreita e a aparência de formulário genérico por um mapa âncora responsivo, com painel lateral no desktop e painel inferior no celular, sem alterar regras de negócio, API ou contrato de dados.

**Architecture:** Mantém React Router, MapLibre e CSS existente. A casca autenticada passa a usar uma barra horizontal; o dashboard organiza mapa e ficha em colunas; o mapa ganha chips de base/zoom; recomendações perdem o recuo padrão de `dl`; a landing recebe acabamento tipográfico e estados mais legíveis. Nenhuma dependência nova é adicionada.

**Tech Stack:** React 18, TypeScript, Vite, React Router, MapLibre, Vitest, Testing Library, Playwright, CSS.

**Spec:** `docs/superpowers/specs/2026-11-30-responsividade-e-acabamento-design.md`

## Global Constraints

- Textos de interface e documentação em português do Brasil; identificadores de código em inglês.
- Sem comentários no código; sem credenciais reais; sem dados de produtores no repositório.
- Sem gradientes, Spark, Sedona, modelos complexos, novas dependências ou chamadas de API novas.
- Toda sugestão continua com origem, data, método, confiança quando aplicável e estado de validação.
- NDVI, NDWI e clima continuam sendo indicadores de observação, nunca diagnóstico ou regularização.
- Alvos de toque de pelo menos `44px` e nenhum texto de interface abaixo de `12px`.
- Sem overflow horizontal em `360px`, `768px` e `1440px`.
- Capturas antes/depois precisam ser feitas em servidor Vite, nunca em `file://`.
- Cada tarefa termina com testes passando. Não fazer commit sem autorização explícita.

## Review Focus

- A navegação autenticada precisa permanecer utilizável em `360px` sem virar coluna estreita; teste em Task 1 e Task 5.
- O mapa precisa continuar sendo a área principal em `1440px` e virar o primeiro bloco em `360px`; teste em Task 1 e Task 5.
- `Recomendações` não pode ter `scrollWidth > clientWidth` em `360px`; teste em Task 2 e Task 5.
- Os controles de base e zoom precisam ter nomes acessíveis e alvos de `44px`; teste em Task 3 e Task 5.
- `nesta fase` e `planejado` precisam continuar distinguindo o que já existe do que está previsto; teste em Task 4.
- A landing não pode afirmar diagnóstico, produtividade, rotina sanitária ou regularização; teste em Task 4.

---

### Task 1: Casca e layout do mapa âncora

**Files:**
- Modify: `apps/web/src/app/AppShell.tsx`
- Modify: `apps/web/src/pages/DashboardPage.tsx`
- Modify: `apps/web/src/styles/app.css`
- Test: `apps/web/src/pages/DashboardPage.test.tsx`

**Interfaces:**
- Consumes: `AppShell` atual, `DashboardPage` atual e classes `.app-shell`, `.sidebar`, `.page-grid`, `.map-shell`, `.dashboard-panel`.
- Produces: barra horizontal com marca à esquerda e navegação à direita; mapa em destaque; painel lateral nomeado como `Ficha da propriedade`.

- [x] **Step 1: Escrever testes do painel**
  Em `apps/web/src/pages/DashboardPage.test.tsx`, acrescentar asserção de que `screen.getByRole("complementary", { name: "Ficha da propriedade" })` existe e contém o resumo e o formulário.

- [x] **Step 2: Rodar o teste e confirmar a falha**
  Run: `npm --prefix apps/web run test -- --run src/pages/DashboardPage.test.tsx`
  Expected: FAIL porque o painel ainda não é `complementary` nomeado.

- [x] **Step 3: Ajustar JSX e CSS**
  Em `DashboardPage.tsx`, trocar o `<div className="stack">` direito por `<aside className="stack dashboard-panel" aria-label="Ficha da propriedade">`. Em `AppShell.tsx`, manter a estrutura, mas envolver a marca em `<div className="sidebar-brand">`. Em `app.css`, converter `.app-shell` em linhas `auto 1fr`, `.sidebar` em barra horizontal clara com borda inferior, `.sidebar .nav` em linha com rolagem horizontal, `.page-grid` em `minmax(0, 2fr) minmax(320px, 380px)`, `.map-shell` em cartão com borda de campo e deslocamento rígido, e `.dashboard-panel` em folha com borda superior âmbar no desktop e cantos superiores arredondados no celular.

- [x] **Step 4: Rodar o teste e confirmar o sucesso**
  Run: `npm --prefix apps/web run test -- --run src/pages/DashboardPage.test.tsx`
  Expected: PASS.

---

### Task 2: Recomendações sem recuo

**Files:**
- Modify: `apps/web/src/components/RecommendationList.tsx`
- Modify: `apps/web/src/styles/app.css`
- Test: `apps/web/src/pages/RecommendationsPage.test.tsx`

**Interfaces:**
- Consumes: `RecommendationList` atual e classe `.element-meta`.
- Produces: metadados com `dl`, `dt` e `dd` sem margem lateral padrão e quebras em identificadores longos.

- [x] **Step 1: Escrever teste de estrutura**
  Em `apps/web/src/pages/RecommendationsPage.test.tsx`, acrescentar asserção de que cada cartão de sugestão mantém `Origem`, `Data da observação`, `Método`, `Confiança` e `Validação` dentro de um `definition list` com `class="element-meta"`.

- [x] **Step 2: Rodar o teste e confirmar a falha**
  Run: `npm --prefix apps/web run test -- --run src/pages/RecommendationsPage.test.tsx`
  Expected: FAIL se a estrutura semântica for alterada sem o contêiner esperado.

- [x] **Step 3: Ajustar CSS**
  Em `app.css`, zerar `margin` de `dd` dentro de `.element-meta`, definir `min-width: 0` nos filhos, manter `overflow-wrap: anywhere` e limitar `.element-meta` a uma coluna quando o cartão for estreito. Não alterar textos nem dados exibidos.

- [x] **Step 4: Rodar o teste e confirmar o sucesso**
  Run: `npm --prefix apps/web run test -- --run src/pages/RecommendationsPage.test.tsx`
  Expected: PASS.

---

### Task 3: Chips de base e zoom no mapa

**Files:**
- Modify: `apps/web/src/components/MapCanvas.tsx`
- Modify: `apps/web/src/components/MapCanvas.test.tsx`
- Modify: `apps/web/src/styles/app.css`

**Interfaces:**
- Consumes: `mapRef` existente, `baseLayer`, `setBaseLayer` e `.basemap-control`.
- Produces: botões `Aproximar mapa` e `Afastar mapa`, grupo `Nível de zoom`, e chips com no mínimo `44px` de altura.

- [x] **Step 1: Escrever testes dos controles**
  Em `MapCanvas.test.tsx`, acrescentar teste que renderiza o mapa, localiza `getByRole("group", { name: "Nível de zoom" })`, clica em `Aproximar mapa` e `Afastar mapa` e verifica que `zoomIn` e `zoomOut` do mock foram chamados. Acrescentar `zoomIn` e `zoomOut` ao mock de `Map`.

- [x] **Step 2: Rodar o teste e confirmar a falha**
  Run: `npm --prefix apps/web run test -- --run src/components/MapCanvas.test.tsx`
  Expected: FAIL porque os botões ainda não existem.

- [x] **Step 3: Implementar os controles**
  Em `MapCanvas.tsx`, acrescentar `<div className="basemap-control" role="group" aria-label="Nível de zoom">` com dois botões que chamam `mapRef.current?.zoomIn()` e `mapRef.current?.zoomOut()`. Em `app.css`, elevar `min-height` dos botões de `.basemap-control` para `44px`, estilizar `.map-toolbar` como faixa de ferramentas e transformar o status em chip compacto.

- [x] **Step 4: Rodar o teste e confirmar o sucesso**
  Run: `npm --prefix apps/web run test -- --run src/components/MapCanvas.test.tsx`
  Expected: PASS.

---

### Task 4: Acabamento da landing

**Files:**
- Modify: `apps/web/src/styles/app.css`
- Test: `apps/web/src/pages/LandingPage.test.tsx`
- Test: `apps/web/src/components/ProcessTrail.test.tsx`

**Interfaces:**
- Consumes: classes `.landing-kicker`, `.landing-copy h1`, `.landing-lead`, `.process-trail`, `.process-trail__state`, `.survey-sheet__ticks`, `.survey-sheet__legend`.
- Produces: hierarquia tipográfica mais forte e estados legíveis sem alterar textos honestos.

- [x] **Step 1: Escrever testes de conteúdo**
  Em `LandingPage.test.tsx`, garantir que a chamada principal e a frase de observação continuam presentes. Em `ProcessTrail.test.tsx`, garantir que os textos `nesta fase` e `planejado` continuam presentes com as contagens atuais.

- [x] **Step 2: Rodar os testes e confirmar que passam**
  Run: `npm --prefix apps/web run test -- --run src/pages/LandingPage.test.tsx src/components/ProcessTrail.test.tsx`
  Expected: PASS; estes testes protegem o conteúdo durante a mudança visual.

- [x] **Step 3: Ajustar CSS**
  Em `app.css`, aumentar o destaque do kicker com fonte monoespaçada e traço superior, elevar o peso visual do título e do lead, transformar `.process-trail__state` em etiqueta com `font-size: 12px` e borda, aumentar `survey-sheet__ticks`/`legend` para `12px` e reforçar os cantos da folha com borda dupla sem gradiente.

- [x] **Step 4: Rodar os testes e confirmar que continuam passando**
  Run: `npm --prefix apps/web run test -- --run src/pages/LandingPage.test.tsx src/components/ProcessTrail.test.tsx`
  Expected: PASS.

---

### Task 5: Verificação visual e integração

**Files:**
- Modify: `docs/README.md`
- Test: `/tmp/opencode/agd056_visual_check.py`

**Interfaces:**
- Consumes: servidor Vite do worktree e rotas `/`, `/login`, `/cadastro`.
- Produces: capturas antes/depois e relatório de largura/fonte/toque.

- [x] **Step 1: Capturar antes**
  Com o servidor do checkout principal em `http://127.0.0.1:3002`, executar o script de verificação com saída `/tmp/opencode/agd056-before`. Confirmar que ele registra os problemas atuais sem alterar código.

- [x] **Step 2: Capturar depois**
  Iniciar Vite no worktree em porta livre e executar o mesmo script com saída `/tmp/opencode/agd056-after`. Expected: `scrollWidth <= clientWidth` em `/login`, `/cadastro` e `/` nos viewports `360`, `768`, `1440`; nenhum texto de interface com fonte `< 12px`; alvos de toque do mapa com pelo menos `44px`.

- [x] **Step 3: Rodar verificações completas**
  Run no worktree: `npm run lint`, `npm run typecheck`, `npm run test -- --run`, `npm run build`, `docker compose -f infra/docker-compose.yml config -q` a partir da raiz.
  Expected: todos PASS.

- [x] **Step 4: Atualizar índice**
  Acrescentar em `docs/README.md` a linha do plano AGD-056 ao lado do design doc já indexado.

- [x] **Step 5: Integrar**
  Após todas as verificações, mesclar `feature/AGD-056-ui` em `developer` localmente, sem push, e mover o cartão AGD-056 para `Concluído`.
