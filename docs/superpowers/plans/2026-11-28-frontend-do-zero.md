# Refazer frontend do zero Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir o frontend atual por uma aplicação React funcional, visualmente própria, servida de verdade pelo Compose e alinhada ao contrato da AGD-051.

**Architecture:** React Router separa Login, Home e Detalhe; TanStack Query owns server state; um cliente HTTP único adiciona token e traduz erros; MapLibre é o centro da experiência e o painel lateral é o caderno de propriedades. O build estático é gerado em Docker e servido por nginx com fallback de SPA, usando o mesmo origin do proxy `/api/v1`.

**Tech Stack:** React 18, TypeScript, Vite 5, MapLibre GL 4, TanStack Query 5, Zod 3, Vitest, Testing Library, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`, nginx 1.27.

**Spec:** `docs/superpowers/specs/2026-11-28-frontend-do-zero-design.md`

## Global Constraints

- Sem comentários no código. Identificadores em inglês. Textos de interface em português do Brasil.
- React 18 + TypeScript + Vite + MapLibre + TanStack Query + Zod; não introduzir outros frameworks de UI.
- Dev server na porta `3002` com `strictPort: true`.
- `BASE_URL` padrão: `/api/v1`; login: `POST /auth/token` com formulário `username` e `password`.
- Token em `sessionStorage` sob `agrodigital.token`; 401 limpa o token e oferece caminho para `/login`.
- `GET /properties` responde array simples; filtros `name`, `municipality`, `state`, `size_class`; UI fixa `limit=100`.
- Geometria enviada como `Polygon` em SRID 4326; área e perímetro exibidos vêm da API, nunca calculados no navegador.
- Exclusão é física, restrita ao `owner_id`, e exige confirmação em duas etapas.
- Dados simulados não aparecem como sugestão, alerta ou camada temática. `inferences` reais da API podem aparecer na ficha com origem, data, método, confiança e validação.
- Sem afirmação de diagnóstico, produtividade, rutina sanitária ou regularização ambiental/fundiária.
- Verificações obrigatórias: `npm --prefix apps/web run lint`, `typecheck`, `test -- --run`, `build`; `docker compose -f infra/docker-compose.yml config -q` com `--env-file`.

## Review Focus

- Token ausente ou 401 em qualquer chamada deve levar ao login sem deixar uma tela morta. Teste: `LoginPage.test.tsx` e `HomePage.test.tsx` cobrem limpeza do token e link para `/login`.
- Menos de três vértices ou vértices consecutivos idênticos não podem gerar PUT/POST. Teste: `MapCanvas.test.tsx` e `HomePage.test.tsx` cobrem bloqueio com mensagem.
- Filtros precisam chegar à API e a lista e o mapa precisam mostrar o mesmo conjunto carregado. Teste: `HomePage.test.tsx` verifica query params e sincronização.
- Edição não pode apagar metadados ao salvar geometria nem perder campos opcionais nulos. Teste: `PropertyPage.test.tsx` cobre PATCH e PUT separados com `inferences` preservadas.
- Exclusão pede confirmação, chama DELETE uma vez e volta para a home com a lista invalidada. Teste: `PropertyPage.test.tsx` cobre as duas etapas e a navegação.

---

### Task 1: Base do cliente e identidade visual

**Files:**
- Modify: `apps/web/src/lib/api.ts`, `apps/web/src/lib/auth.ts`, `apps/web/src/types/api.ts`
- Create: `apps/web/src/lib/schemas.ts`
- Modify: `apps/web/package.json`, `apps/web/vite.config.ts`, `apps/web/index.html`, `apps/web/src/env.d.ts`, `apps/web/src/main.tsx`
- Create: `apps/web/src/styles/tokens.css`, `apps/web/src/styles/app.css`
- Delete: `apps/web/src/styles.css`, `apps/web/src/components/Dashboard.tsx`, `apps/web/src/components/SuggestionReview.tsx`, `apps/web/src/components/LayerPanel.tsx`
- Test: `apps/web/src/lib/api.test.ts`, `apps/web/src/lib/auth.test.ts`, `apps/web/src/viteServerPort.test.ts`

**Interfaces:**
- Consumes: contrato da API em `docs/architecture/api.md`.
- Produces: `ApiError`, `apiGet`, `apiPost`, `apiPatch`, `apiPut`, `apiDelete`, `getToken`, `setToken`, `clearToken`, `login`, `propertySchema`, `propertyListSchema`, `Property`, `PropertyFilters`.

- [ ] **Step 1: Instalar fontes locais e escrever testes do cliente HTTP**

```ts
it("envia Authorization e retorna dados validados", async () => {
  setToken("token-de-teste");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([]), { status: 200 })));
  await expect(apiGet("/properties")).resolves.toEqual([]);
  expect(fetch).toHaveBeenCalledWith("/api/v1/properties", expect.objectContaining({
    headers: expect.objectContaining({ Authorization: "Bearer token-de-teste" }),
  }));
});
```

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npm --prefix apps/web test -- --run src/lib/api.test.ts src/lib/auth.test.ts`
Expected: FAIL por módulos/implementação ausente.

- [ ] **Step 3: Implementar cliente, auth, schemas e configuração**

`api.ts` usa `fetch`, lança `ApiError` com `status` e mensagem do `detail`, trata `204` como `undefined`. `auth.ts` implementa `login(username, password)` em `/auth/token` e distingue 401 de falha de rede. `vite.config.ts` mantém porta `3002` e adiciona proxy `/api` para `process.env.API_PROXY_TARGET ?? "http://localhost:18100"`. `env.d.ts` declara `VITE_API_BASE_URL`, `VITE_MAP_STYLE_URL`, `VITE_MAP_API_KEY` e `VITE_GEOCODER_URL`.

- [ ] **Step 4: Aplicar tokens visuais e shells de estilo**

`tokens.css` define as cores e fontes do spec; `app.css` define shell, painel, tabela de dados, botões, foco visível e media query mobile. `index.html` usa `lang="pt-BR"` e título `AgroDigital Twin`.

- [ ] **Step 5: Rodar testes e commitar**

Run: `npm --prefix apps/web test -- --run src/lib/api.test.ts src/lib/auth.test.ts src/viteServerPort.test.ts`
Expected: PASS.

```bash
git add apps/web
git commit -m "feat(web): recriar base do cliente e identidade visual" -m "Refs: AGD-053"
```

### Task 2: Login e casca da aplicação

**Files:**
- Create: `apps/web/src/app/App.tsx`, `apps/web/src/app/AppShell.tsx`, `apps/web/src/hooks/useAuth.ts`
- Modify: `apps/web/src/pages/LoginPage.tsx`, `apps/web/src/pages/LoginPage.test.tsx`, `apps/web/src/main.tsx`, `apps/web/src/App.test.tsx`
- Delete: `apps/web/src/App.tsx`, `apps/web/src/components/AppShell.tsx`

**Interfaces:**
- Consumes: `login`, `getToken`, `clearToken` da Task 1.
- Produces: rotas `/`, `/login`, `/propriedades/:id`; `useAuth()` com `{ isAuthenticated, logout }`.

- [ ] **Step 1: Escrever teste de login**

```tsx
it("entra com usuário e senha e abre a home", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ access_token: "abc" }), { status: 200 })));
  render(<MemoryRouter initialEntries={["/login"]}><QueryClientProvider client={client}><Routes><Route path="/login" element={<LoginPage />} /><Route path="/" element={<div>Home</div>} /></Routes></QueryClientProvider></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Usuário"), { target: { value: "ana" } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "segredo" } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  expect(await screen.findByText("Home")).toBeTruthy();
});
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run: `npm --prefix apps/web test -- --run src/pages/LoginPage.test.tsx`
Expected: FAIL por página ausente.

- [ ] **Step 3: Implementar LoginPage, AppShell e rotas**

`LoginPage` usa rótulos “Usuário” e “Senha”, botão “Entrar”, mensagens `Credenciais inválidas.` para 401 e `Não foi possível conectar à API.` para erro de rede. `AppShell` mostra marca, link `Propriedades`, link `Sair` quando autenticado e `Entrar` quando não. `useAuth` lê `sessionStorage` e reage a mudanças de rota.

- [ ] **Step 4: Rodar testes e commitar**

Run: `npm --prefix apps/web test -- --run src/pages/LoginPage.test.tsx src/App.test.tsx`
Expected: PASS.

```bash
git add apps/web
git commit -m "feat(web): recriar login e navegação" -m "Refs: AGD-053"
```

### Task 3: Home com mapa, lista, filtros e cadastro

**Files:**
- Modify: `apps/web/src/hooks/useProperties.ts`, `apps/web/src/components/MapCanvas.tsx`, `apps/web/src/components/PropertyList.tsx`, `apps/web/src/components/PropertyForm.tsx`, `apps/web/src/components/LocationSearch.tsx`, `apps/web/src/lib/geocode.ts`, `apps/web/src/lib/mapConfig.ts`, `apps/web/src/pages/HomePage.tsx`
- Create: `apps/web/src/pages/HomePage.test.tsx`, `apps/web/src/components/MapCanvas.test.tsx`, `apps/web/src/components/PropertyList.test.tsx`, `apps/web/src/components/PropertyForm.test.tsx`
- Delete: `apps/web/src/components/LocationSearch.test.tsx`, `apps/web/src/lib/geocode.test.ts`

**Interfaces:**
- Consumes: `useAuth`, `apiGet`, `apiPost`, `propertyListSchema`, `Property`, `PropertyFilters`.
- Produces: `useProperties(filters)` retornando `{ properties, isLoading, error, refetch }`; `useCreateProperty()` com `mutateAsync(input)`; `MapCanvasProps` com `properties`, `draftPoints`, `editable`, `initialGeometry`, `focusLocation`, `onDraftChange`; `LocationSearch` com `onSelect`.

- [ ] **Step 1: Escrever testes de filtros, sincronização e geometria inválida**

```tsx
it("envia filtros e mostra a mesma lista no mapa", async () => {
  renderHomeWithFetch([propertyFixture]);
  fireEvent.change(screen.getByLabelText("Município"), { target: { value: "Santa Bárbara" } });
  await waitFor(() => expect(fetch).toHaveBeenCalledWith(expect.stringContaining("municipality=Santa%20B%C3%A1rbara"), expect.anything()));
  expect(screen.getByTestId("map-property-count").textContent).toBe("1");
});

it("bloqueia cadastro com menos de três vértices", async () => {
  renderHomeWithFetch([]);
  clickMapTwice();
  fireEvent.click(screen.getByRole("button", { name: "Cadastrar propriedade" }));
  expect(await screen.findByRole("alert").textContent).toContain("Desenhe pelo menos três vértices.");
});

it("oferece login quando a listagem responde 401", async () => {
  renderHomeWithFetch(new Response(JSON.stringify({ detail: "Unauthorized" }), { status: 401 }));
  expect(await screen.findByRole("link", { name: "Ir para login" })).toBeTruthy();
});
```

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npm --prefix apps/web test -- --run src/pages/HomePage.test.tsx src/components/MapCanvas.test.tsx`
Expected: FAIL por páginas/componentes ausentes.

- [ ] **Step 3: Implementar hooks e componentes**

`useProperties` usa query key `["properties", filters]` e `limit=100`. `MapCanvas` cria o mapa uma vez; converte `properties` em GeoJSON; desenha rascunho e markers; `onDraftChange` recebe pontos sem o ponto de fechamento; rejeita ponto consecutivo idêntico; mostra `data-testid="map-property-count"`. `PropertyList` mostra nome, município/UF, classe, área em hectares e botão “Abrir”. `PropertyForm` envia `name`, `activities`, `geometry_source`, `municipality` e `state` no cadastro. `LocationSearch` mantém busca explícita, cooldown de 1s e fonte visível.

- [ ] **Step 4: Rodar testes e commitar**

Run: `npm --prefix apps/web test -- --run src/pages/HomePage.test.tsx src/components/MapCanvas.test.tsx src/components/PropertyList.test.tsx src/components/PropertyForm.test.tsx`
Expected: PASS.

```bash
git add apps/web
git commit -m "feat(web): recriar home mapa lista e cadastro" -m "Refs: AGD-053"
```

### Task 4: Detalhe, edição de metadados, vértices e exclusão

**Files:**
- Modify: `apps/web/src/hooks/useProperty.ts`, `apps/web/src/pages/PropertyPage.tsx`, `apps/web/src/pages/PropertyPage.test.tsx`

**Interfaces:**
- Consumes: `useAuth`, `apiGet`, `apiPatch`, `apiPut`, `apiDelete`, `propertySchema`, `MapCanvas`.
- Produces: `useProperty(id)` e mutations `useUpdateProperty`, `useUpdatePropertyGeometry`, `useDeleteProperty`.

- [ ] **Step 1: Escrever testes de edição e exclusão**

```tsx
it("salva metadados sem alterar geometria", async () => {
  renderPropertyPage(propertyFixture);
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Sítio Novo" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar dados" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/properties/"), expect.objectContaining({ method: "PATCH" })));
});

it("exclui após confirmação", async () => {
  renderPropertyPage(propertyFixture);
  fireEvent.click(screen.getByRole("button", { name: "Excluir propriedade" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/properties/"), expect.objectContaining({ method: "DELETE" })));
});
```

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npm --prefix apps/web test -- --run src/pages/PropertyPage.test.tsx`
Expected: FAIL por página ausente.

- [ ] **Step 3: Implementar ficha e editor**

`PropertyPage` carrega com `useProperty`, mostra medidas em `IBM Plex Mono`, `inferences` reais quando presentes e mantém PATCH separado de PUT. `MapCanvas` em `editable` recebe `initialGeometry`, permite incluir, arrastar e remover vértices; “Remover vértice N” e “Desfazer” usam texto explícito. PUT exige no mínimo três pontos e rejeita consecutivos idênticos. Exclusão usa dois botões distintos e navega para `/` após 204.

- [ ] **Step 4: Rodar testes e commitar**

Run: `npm --prefix apps/web test -- --run src/pages/PropertyPage.test.tsx`
Expected: PASS.

```bash
git add apps/web
git commit -m "feat(web): recriar ficha e edição de propriedade" -m "Refs: AGD-053"
```

### Task 5: Servir o build real no Compose

**Files:**
- Modify: `infra/web/Dockerfile`, `infra/docker-compose.yml`, `infra/nginx/nginx.conf`, `.env.example`
- Create: `infra/web/nginx.conf`
- Test: `infra/web/Dockerfile`, `infra/docker-compose.yml`

**Interfaces:**
- Consumes: build Vite da Task 1 e rotas das Tasks 2–4.
- Produces: imagem `web` com `dist`, nginx com fallback SPA, build args `VITE_*`.

- [ ] **Step 1: Escrever verificação de configuração**

Run: `docker compose --env-file .env -f infra/docker-compose.yml config --format json`
Expected: serviço `web` contém `build.args` com as quatro variáveis `VITE_*` e monta `infra/web/nginx.conf`.

- [ ] **Step 2: Implementar Dockerfile e nginx**

Dockerfile usa estágio `node:20-alpine` com `npm ci`, copia `apps/web`, transforma ARGs `VITE_*` em ENV antes de `npm run build`, e estágio final `nginx:1.27-alpine` copiando `dist` e `infra/web/nginx.conf`. O nginx interno escuta 80 e usa `try_files $uri $uri/ /index.html`.

- [ ] **Step 3: Ajustar Compose e variáveis**

`infra/docker-compose.yml` passa build args com defaults `${VITE_API_BASE_URL:-/api/v1}`, `${VITE_MAP_STYLE_URL:-}`, `${VITE_MAP_API_KEY:-}` e `${VITE_GEOCODER_URL:-https://nominatim.openstreetmap.org/search}`. `.env.example` troca `VITE_API_BASE_URL` para `/api/v1` e documenta `API_PROXY_TARGET=http://localhost:18100` como variável do Vite dev server.

- [ ] **Step 4: Validar config e commitar**

Run: `docker compose --env-file .env -f infra/docker-compose.yml config -q`
Expected: saída 0.

```bash
git add .env.example infra
git commit -m "feat(infra): servir build real da web no compose" -m "Refs: AGD-053"
```

### Task 6: Documentação e verificação final

**Files:**
- Modify: `apps/web/README.md`, `docs/operations/configuracao.md`, `docs/operations/execucao-e-testes.md`, `docs/project/kanban.md`, `docs/README.md`

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces: documentação alinhada ao fluxo real e ao estado do board.

- [ ] **Step 1: Atualizar documentação**

Descrever que `make dev-up` serve o build real em `8081` e via proxy em `8080`; que o Vite dev server usa `3002` e proxy `/api` para `18100`; que `VITE_API_BASE_URL=/api/v1` evita CORS; que não há dados simulados na home; que usuários vêm da API/seed. Registrar AGD-052 como pendente e AGD-053 em andamento até o merge.

- [ ] **Step 2: Rodar verificação completa**

Run:
```bash
npm --prefix apps/web run lint
npm --prefix apps/web run typecheck
npm --prefix apps/web test -- --run
npm --prefix apps/web run build
docker compose --env-file .env -f infra/docker-compose.yml config -q
git diff --check
```
Expected: todos com saída 0; build sem erro (aviso de chunk grande é conhecido).

- [ ] **Step 3: Commitar**

```bash
git add apps/web/README.md docs
git commit -m "docs: alinhar frontend reconstruído" -m "Refs: AGD-053"
```
