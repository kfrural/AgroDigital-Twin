# Experiência completa do produto — implementation plan

> **For agentic workers:** implementar Tasks na ordem, com TDD. Usuário autorizou execução direta em 2026-11-29; não interromper para revisão deste plano.

**Goal:** entregar a AGD-054 com landing pública, login, painel autenticado, ficha da propriedade, inventário editável de casa/lago/lavoura/curral e recomendações rastreáveis, mantendo `developer` verificada e o board atualizado.

**Design:** `docs/superpowers/specs/2026-11-29-experiencia-produto-design.md`.
**Status:** Tasks 1 a 7 concluídas em 2026-11-29.

## Tech Stack

- Frontend: React 18, TypeScript, Vite 5, React Router 6, TanStack Query 5, MapLibre 4, Zod 3, Vitest 2, Testing Library.
- Backend: FastAPI, SQLAlchemy 2, Pydantic 2, Alembic, pytest.
- Ambiente: Node 22, PostgreSQL/PostGIS, Docker Compose; `make` usa `PYTHON` configurável.
- Comando de teste rápido: `npm --prefix apps/web run test`.

## Global Constraints

- Aplicar `docs/superpowers/specs/2026-11-29-experiencia-produto-design.md`: tokens `--soil`, `--field`, `--moss`, `--paper`, `--ochre`, `--signal`; IBM Plex Sans para interface; IBM Plex Mono somente para coordenadas, áreas, perímetros, ids e datas.
- Geometrias em SRID 4326; área e perímetro em UTM antes de hectares, sempre vindos da API.
- Toda recomendação precisa expor origem, data, método, confiança quando aplicável e estado de validação.
- Nunca afirmar diagnóstico, produtividade, rotina sanitária ou regularização ambiental e fundiária.
- Dados simulados precisam estar rotulados como simulados.
- Sem comentários no código; identificadores em inglês; textos e docs em pt-BR; sem emojis; sem credenciais reais.
- Uma issue, uma branch, um propósito. AGD-054 permanece em `feature/AGD-054-frontend-produto`.
- Antes de cada commit: rodar o comando de teste relevante e o lint/typecheck do escopo tocado.

## Review Focus

- Landing sem token: nunca chamar `/properties` nem mostrar dados da propriedade.
- Login inválido: mensagem clara, sem vazar detalhes da API além do `detail` já existente.
- Token expirado: limpar token, exibir link de login e não deixar a tela em estado indefinido.
- Propriedade sem inferências: não renderizar bloco vazio.
- Lista vazia e carregamento: estados distintos, sem confundir "carregando" com "nenhuma propriedade".
- Polígono com menos de três vértices ou vértices consecutivos repetidos: bloquear antes da requisição.
- Elemento fora do polígono: mostrar erro de validação da API sem fechar o formulário.
- Recomendação sem origem ou data: exibir "Não informada" e manter o estado de validação visível.
- Usuário sem permissão sobre a propriedade: não permitir PATCH/DELETE de elementos de outro `owner_id`.

## Tasks

### Task 1: fundação visual e landing pública

**Arquivos:**
- `apps/web/src/styles/tokens.css`
- `apps/web/src/styles/app.css`
- `apps/web/src/main.tsx`
- `apps/web/src/app/App.tsx`
- `apps/web/src/app/PublicShell.tsx`
- `apps/web/src/components/SurveySheet.tsx`
- `apps/web/src/pages/LandingPage.tsx`
- `apps/web/src/pages/LandingPage.test.tsx`

**Interface e comportamento esperado:**
- `LandingPage` renderiza título "Seu terreno, lido no detalhe." e CTA "Abrir meu terreno" apontando para `/login`.
- `SurveySheet` desenha um polígono com quatro etiquetas: Casa, Lago, Lavoura e Curral, com `role="img"` e `aria-label` descrevendo a folha de levantamento.
- A landing inclui o aviso "Observações apoiam decisões; não substituem diagnóstico.".
- `App` usa `PublicShell` quando `!isAuthenticated` e `AppShell` quando autenticado.

**Passos:**
1. RED: criar `LandingPage.test.tsx` com os quatro rótulos, CTA e aviso; executar `npm --prefix apps/web run test` e observar falha.
2. GREEN: atualizar tokens e CSS base; criar `SurveySheet` em SVG inline; criar `LandingPage`; alternar o shell em `App.tsx`.
3. REFACTOR: remover estilos de eyebrow/sombra genérica que sobrarem da página antiga; manter `.app-shell` apenas para a área autenticada.
4. Verificar: `npm --prefix apps/web run lint`, `typecheck`, `test`.
5. Commit: `feat(web): criar landing de levantamento`, `Refs: AGD-054`.

### Task 2: login e painel autenticado

**Arquivos:**
- `apps/web/src/pages/LoginPage.tsx`
- `apps/web/src/pages/LoginPage.test.tsx`
- `apps/web/src/pages/DashboardPage.tsx`
- `apps/web/src/pages/DashboardPage.test.tsx`
- `apps/web/src/app/AppShell.tsx`
- `apps/web/src/styles/app.css`

**Interface e comportamento esperado:**
- `LoginPage` apresenta campos "Usuário" e "Senha", botão "Entrar" e mensagem de erro em `role="alert"` quando a autenticação falha.
- `DashboardPage` concentra `LocationSearch`, `MapCanvas`, formulário de cadastro, resumo e lista filtrada.
- `AppShell` mostra navegação lateral com Propriedades, Casa, Lago, Lavoura, Curral e Recomendações; itens por categoria exigem uma propriedade ativa selecionada.
- A seleção da propriedade ativa é feita ao abrir `/propriedades/:id`; os links de categoria usam esse `:id`.

**Passos:**
1. RED: testes de submissão do login e de painel com uma propriedade simulada; observar falha.
2. GREEN: redesenhar `LoginPage` e mover o conteúdo autenticado de `HomePage` para `DashboardPage`; `HomePage` passa a renderizar `LandingPage` ou `DashboardPage` conforme `isAuthenticated`.
3. REFACTOR: simplificar `AppShell` para um único destino por categoria e manter "Sair" como ação final.
4. Verificar: `npm --prefix apps/web run lint`, `typecheck`, `test`.
5. Commit: `feat(web): redesenhar acesso e painel`, `Refs: AGD-054`.

### Task 3: contratos e hooks de elementos, indicadores e alertas

**Arquivos:**
- `apps/web/src/types/api.ts`
- `apps/web/src/hooks/useElements.ts`
- `apps/web/src/hooks/useElements.test.ts`
- `apps/web/src/hooks/useSignals.ts`
- `apps/web/src/hooks/useSignals.test.ts`

**Interface e comportamento esperado:**
- `TerritoryElement` tipa `id`, `property_id`, `category`, `name`, `geometry`, `attributes`, `source_id`, `observed_at`, `detection_method`, `confidence`, `validation_status` e `created_at`.
- `useElements(propertyId)` lista; `useCreateElement`, `useUpdateElement` e `useDeleteElement` invalidam a lista da propriedade.
- `useIndicators(propertyId)` e `useAlerts(propertyId)` leem os endpoints existentes e expõem `isLoading`, `error` e `refetch`.

**Passos:**
1. RED: testes com `vi.stubGlobal("fetch", ...)` para rotas de elemento e sinais; observar falha.
2. GREEN: adicionar tipos e hooks usando `apiGet`, `apiPost`, `apiPatch` e `apiDelete` já existentes.
3. REFACTOR: centralizar chaves de query em `src/lib/queryKeys.ts` se houver duplicação.
4. Verificar: `npm --prefix apps/web run lint`, `typecheck`, `test`.
5. Commit: `feat(web): tipar inventario e sinais`, `Refs: AGD-054`.

### Task 4: endpoints de edição e exclusão de elementos

**Arquivos:**
- `apps/api/src/agrodigital/schemas.py`
- `apps/api/src/agrodigital/routers/elements.py`
- `apps/api/tests/integration/test_elements.py`
- `docs/api/contratos.md`, se existir índice equivalente

**Interface e comportamento esperado:**
- `GET /properties/{property_id}/elements/{element_id}` retorna 404 quando o elemento não pertence à propriedade ou ao usuário autenticado.
- `PATCH /properties/{property_id}/elements/{element_id}` aceita `name`, `geometry`, `attributes`, `observed_at`, `detection_method`, `confidence` e `validation_status`; preserva `category`.
- `DELETE /properties/{property_id}/elements/{element_id}` retorna 204 e não permite remover elemento de outro proprietário.
- A geometria enviada continua validada como contida no polígono da propriedade.

**Passos:**
1. RED: escrever testes de integração para os três endpoints, incluindo tentativa de acesso a elemento de outro usuário; executar `make PYTHON=/tmp/opencode/venv-agd050/bin/python test` e registrar se o PostGIS local não estiver disponível.
2. GREEN: adicionar `TerritoryElementUpdate` e os três handlers, reaproveitando `get_owned_property` e a validação de contenção existente.
3. REFACTOR: extrair helper de carregamento de elemento se o mesmo filtro aparecer mais de uma vez.
4. Verificar: `make PYTHON=/tmp/opencode/venv-agd050/bin/python lint`, `typecheck`, `test` e `docker compose -f infra/docker-compose.yml config -q`.
5. Commit: `feat(api): permitir editar elementos`, `Refs: AGD-054`.

### Task 5: inventário e telas por elemento

**Arquivos:**
- `apps/web/src/components/ElementForm.tsx`
- `apps/web/src/components/ElementList.tsx`
- `apps/web/src/pages/ElementCategoryPage.tsx`
- `apps/web/src/pages/ElementCategoryPage.test.tsx`
- `apps/web/src/pages/PropertyPage.tsx`
- `apps/web/src/components/MapCanvas.tsx`
- `apps/web/src/app/App.tsx`

**Interface e comportamento esperado:**
- A ficha da propriedade linka para `/propriedades/:id/elementos/casa`, `.../lago`, `.../lavoura` e `.../curral`.
- `ElementCategoryPage` mostra apenas elementos da categoria da URL, com formulário de criação e ações de editar e excluir.
- Casa e curral usam geometria `Point`; lago e lavoura usam `Polygon`, com no mínimo três vértices.
- `MapCanvas` aceita `selectionMode`, `selectedGeometry` e `onGeometryChange` sem quebrar o modo de desenho de polígono existente.
- Cada item exibe origem, data, método, confiança e validação quando presentes.

**Passos:**
1. RED: testes de navegação por categoria, criação de ponto, erro de polígono curto e confirmação de exclusão; observar falha.
2. GREEN: implementar formulário, lista, página por categoria e seleção de ponto no mapa.
3. REFACTOR: manter a validação de contenção no backend e reutilizar o mesmo MapCanvas nas telas de propriedade e elementos.
4. Verificar: `npm --prefix apps/web run lint`, `typecheck`, `test`, `build`.
5. Commit: `feat(web): registrar elementos por categoria`, `Refs: AGD-054`.

### Task 6: recomendações rastreáveis

**Arquivos:**
- `apps/web/src/pages/RecommendationsPage.tsx`
- `apps/web/src/pages/RecommendationsPage.test.tsx`
- `apps/web/src/components/RecommendationList.tsx`
- `apps/web/src/styles/app.css`

**Interface e comportamento esperado:**
- `RecommendationsPage` lista alertas e indicadores da propriedade ativa.
- Cada linha mostra título, origem, data, método, confiança quando houver e estado de validação.
- Quando origem ou data estiverem ausentes, o texto é "Não informada"; nunca há texto sugerindo diagnóstico ou garantia de resultado.
- O cabeçalho explicita: "Sinais de observação; não substituem diagnóstico de campo.".

**Passos:**
1. RED: teste com alerta simulado sem origem e indicador com confiança; observar falha.
2. GREEN: implementar página e lista com estados de carregamento, erro e vazio.
3. REFACTOR: compartilhar formatação de confiança e validação com a ficha da propriedade.
4. Verificar: `npm --prefix apps/web run lint`, `typecheck`, `test`, `build`.
5. Commit: `feat(web): mostrar recomendacoes rastreaveis`, `Refs: AGD-054`.

### Task 7: documentação, board e verificação final

**Arquivos:**
- `docs/README.md`
- `docs/project/issues.csv`
- `docs/superpowers/plans/2026-11-29-experiencia-produto.md`, se o plano mudar durante a execução
- `README.md`, apenas se uma nova variável ou comando de frontend precisar ser documentado

**Interface e comportamento esperado:**
- Índice da documentação aponta para o design doc e o plano da AGD-054.
- Cartão #59 permanece em `Em Andamento` durante a execução.
- Ao abrir PR para `developer`, mover #59 para `Revisão`; após merge, para `Concluído`.

**Passos:**
1. Atualizar documentação correspondente sem duplicar regras de spec e plano.
2. Rodar `npm --prefix apps/web run lint`, `typecheck`, `test`, `build`.
3. Rodar `make lint`, `make typecheck`, `make test` e `docker compose -f infra/docker-compose.yml config -q`.
4. Conferir `git status`, `git diff --stat` e `git log --oneline origin/developer..HEAD`.
5. Fazer push da branch, abrir PR para `developer`, mover cartão para `Revisão` e acompanhar `gh pr checks`.

## Notas de execução

- Se uma verificação não puder rodar, declarar explicitamente no relatório final; nunca presumir sucesso.
- Não usar `--force` em `developer` ou `main`; rebase local da feature pode usar `--force-with-lease`.
- Não mesclar o PR sem o usuário pedir; o pedido atual autoriza push e PR, não merge.
