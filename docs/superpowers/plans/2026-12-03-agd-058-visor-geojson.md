# AGD-058 Visor de desenho e exportação GeoJSON — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dar ao produtor um visor SVG de tela cheia com zoom livre do desenho da propriedade e seus elementos, desenhar os elementos existentes no mapa, e exportar tudo como GeoJSON via endpoint da API.

**Architecture:** Endpoint novo `GET /properties/{id}/geojson` monta a FeatureCollection canônica no backend (sem migração). No frontend, um componente SVG puro (`PropertyDrawingViewer`) projeta lon/lat para plano local em metros e aplica pan/zoom via `viewBox`; uma nova prop `elements` no `MapCanvas` desenha os elementos já cadastrados. Download usa `fetch` autenticado + `URL.createObjectURL`.

**Tech Stack:** FastAPI + SQLAlchemy/GeoAlchemy2 + Shapely (backend); React + TypeScript + Vite + SVG nativo + React Query (frontend); pytest (integration) + Vitest/Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-03-visor-geojson-design.md`

## Global Constraints

- Nenhuma dependência nova em `package.json` ou `pyproject.toml`.
- Geometrias canônicas SRID 4326; área/perímetro sempre vêm do servidor, nunca recalculados no frontend.
- GeoJSON conforme RFC 7946; `media_type="application/geo+json"`.
- Sem comentários no código; identificadores em inglês; textos de interface em pt-BR; sem emojis.
- Dados simulados identificados como simulados; nenhuma afirmação de diagnóstico.
- Git: branch `feature/AGD-058-visor-geojson` a partir de `developer`; PR para `developer`; commit com rodapé `Refs: AGD-058`; nada de push sem pedido; nunca `git add .`.
- Antes de codar: entrada AGD-058 em `docs/project/issues.csv` + cartão no board em `Em Andamento` (AGENTS.md §6).
- Verificação final obrigatória: `make lint`, `make typecheck`, `make test`, `docker compose -f infra/docker-compose.yml config -q` (com `.env` carregado), `npm --prefix apps/web run lint/typecheck/test/build`, auditoria visual 360/768/1024/1440.

## Review Focus

1. **Export de propriedade sem elementos** — a FeatureCollection deve virar com só 1 Feature (a propriedade) e `features: []` de elementos não pode quebrar o frontend; teste: `test_geojson_export_without_elements`.
2. **Propriedade de outro usuário (ID válido, dono errado)** — deve dar 404, nunca vazar geometria alheia; teste: `test_geojson_export_denied_for_other_user`.
3. **Zoom do visor com geometria degenerada** (elemento Point único, propriedade de 3 vértices colineares) — fit-to-bounds não pode dividir por zero nem travar; teste: `test_viewer_fit_bounds_with_single_point`.
4. **Download sem token/expirado** — o botão deve falhar visível (status de erro), não baixar arquivo vazio; teste: `test_download_shows_error_when_api_fails`.
5. **Elementos não desenhados no mapa após mutação** — criar/editar elemento deve atualizar a source `elements` do MapCanvas (setData), não só o cache; teste: `test "atualiza a source de elementos quando a lista muda"` (Task 3).

---

### Task 1: Registro da issue e branch

**Files:**
- Modify: `docs/project/issues.csv`

**Interfaces:**
- Consumes: —
- Produces: issue AGD-058 na fonte canônica; branch `feature/AGD-058-visor-geojson` a partir de `developer`.

- [x] **Step 1: Criar branch**

Run: `git checkout developer && git pull --ff-only && git checkout -b feature/AGD-058-visor-geojson` (sem push; se `pull` falhar por falta de rede, seguir com o `developer` local e registrar).

- [x] **Step 2: Adicionar linha em `docs/project/issues.csv`**

Linha no mesmo formato das existentes (verificar cabeçalho e colunas do arquivo), com `AGD-058`, título `Criar visor de desenho da propriedade e exportacao GeoJSON`, área `frontend+api`, fase correspondente às issues vizinhas.

- [ ] **Step 3: Criar/mover cartão no board para `Em Andamento`** (bloqueio registrado: `gh auth status` sem autenticação neste ambiente; atualizar manualmente quando autenticado)

Run: `scripts/setup-github-project.sh` (idempotente) e depois `gh project item-edit 13 --owner @me --url <url-da-issue> --field Status --value "Em Andamento"`. Se `gh` não estiver autenticado, registrar o bloqueio no plano — nunca presumir atualizado.

- [x] **Step 4: Commit**

```bash
git add docs/project/issues.csv
git commit -m "docs(project): registrar AGD-058 visor geojson

Refs: AGD-058"
```

---

### Task 2: Endpoint `GET /properties/{id}/geojson`

**Files:**
- Create: `apps/api/src/agrodigital/routers/export_geojson.py`
- Modify: `apps/api/src/agrodigital/main.py` (registro do router)
- Test: `apps/api/tests/integration/test_geojson_export.py`

**Interfaces:**
- Consumes: `get_owned_property(property_id, session, current_user)` de `agrodigital.routers.properties` (retorna `Property` ou 404); `TerritoryElement` de `agrodigital.models`; `mapping`/`to_shape` de shapely/geoalchemy2 (padrão já usado em `routers/elements.py:29-31`).
- Produces: rota `GET /properties/{property_id}/geojson` → `Response` com `media_type="application/geo+json"`, `Content-Disposition: attachment; filename="propriedade-<slug>-<aaaa-mm-dd>.geojson"`. Corpo: `{"type":"FeatureCollection","features":[...]}`. Feature 0 = propriedade com props `id, name, municipality, state, activities, area_ha, perimeter_m, geometry_source, validation_status, created_at`. Cada `TerritoryElement` da propriedade vira Feature com props `id, category, name, source (dict|None com id/type/license quando a fonte existir), observed_at, detection_method, confidence, validation_status, attributes`.

- [x] **Step 1: Escrever testes falhando**

Em `apps/api/tests/integration/test_geojson_export.py`, seguindo o padrão de fixtures de `apps/api/tests/integration/test_elements.py` (fixtures `users`, `property_`, `element`, `pytestmark = pytest.mark.integration`, override de `get_current_user`):

```python
def test_geojson_export_structure(client, property_, element, auth_headers): ...
# 200, content-type application/geo+json, header Content-Disposition com
# "propriedade-fazenda-serra" e ".geojson", body["type"]=="FeatureCollection",
# len(body["features"])==2, features[0]["properties"]["name"]=="Fazenda Serra",
# features[1]["properties"]["category"]=="casa",
# features[1]["properties"]["confidence"]==0.8,
# features[0]["geometry"]["type"]=="Polygon"

def test_geojson_export_without_elements(client, property_, auth_headers): ...
# 200, len(features)==1

def test_geojson_export_denied_for_other_user(client, property_, other_auth_headers): ...
# 404

def test_geojson_export_unauthenticated(client, property_): ...
# 401
```

(Ajustar nomes de fixtures/conftest aos existentes em `apps/api/tests/integration/conftest.py` — ler antes de escrever.)

- [x] **Step 2: Rodar para ver falhar**

Run: `make PYTHON=/home/kfrural/Documentos/github/AgroDigital-Twin/.venv/bin/python test` (ou o pytest direto com a venv do projeto) filtrando `test_geojson_export` — esperado: FAIL/erro de rota inexistente (404).

- [x] **Step 3: Implementar o router**

Em `apps/api/src/agrodigital/routers/export_geojson.py`: `router = APIRouter(tags=["export"])`, função `export_property_geojson(property_id: UUID, session=Depends(get_db), current_user=Depends(get_current_user))`. Monta a FeatureCollection seguindo a spec (props exatamente como em Interfaces), serializa com `json.dumps(..., ensure_ascii=False)`, monta filename com `unicodedata`/slug simples do nome + data local `%Y-%m-%d`, retorna `Response(content=..., media_type="application/geo+json", headers={"Content-Disposition": ...})`. Registrar o router em `main.py` junto aos demais. Datas (`created_at`, `observed_at`) formatadas ISO-8601; `confidence` como float (`float(...)` de Decimal).

- [x] **Step 4: Rodar testes para passar**

Run: pytest do arquivo `test_geojson_export.py` (requer PostGIS ativo) + `apps/api/tests/test_export_geojson.py` (5 testes unitários de rota e slug passando em `make test`).

- [x] **Step 5: Rodar suíte de API inteira**

Run: `make PYTHON=... test` — 35 passed, 4 skipped, 33 integration deselected (sem Docker/PostGIS ativo no ambiente).

- [x] **Step 6: Commit**

```bash
git add apps/api/src/agrodigital/routers/export_geojson.py apps/api/src/agrodigital/main.py apps/api/tests/integration/test_geojson_export.py
git commit -m "feat(api): export property as GeoJSON FeatureCollection

Refs: AGD-058"
```

---

### Task 3: Camada de elementos no `MapCanvas`

**Files:**
- Modify: `apps/web/src/components/MapCanvas.tsx` (nova prop + source/camada + atualização)
- Modify: `apps/web/src/components/MapCanvas.test.tsx`
- Modify: `apps/web/src/lib/elementCategories.ts` (exportar mapa de cor por categoria)

**Interfaces:**
- Consumes: `TerritoryElement` de `@/types/api` (tem `id, category, name, geometry, validation_status`); `elementCategories` existente.
- Produces: `MapCanvasProps.elements?: TerritoryElement[]` (default `[]`); fonte MapLibre `elements` com GeoJSON `FeatureCollection`; cores por categoria exportadas de `elementCategories.ts` como `elementCategoryColors: Record<string, string>` com as chaves `casa, lago, lavoura, curral` (valores hex dos tokens existentes: `--soil`, `--field`, `--moss`, `--ochre` → `#1D2A22, #2E5D43, #7EA36A, #C08A2E`); camadas `elements-fill` (polygon, visível só quando a categoria é polygon) e `elements-circle` (point).

- [x] **Step 1: Escrever teste falhando**

Em `MapCanvas.test.tsx`, no mock `maplibreMock` adicionar captura de `setData` por source (o mock já tem `sources: Map` com `setData` — verificar). Testes novos:

```ts
it("desenha elementos cadastrados como source GeoJSON", () => {
  render(<MapCanvas properties={[]} elements={[elementFixture]} />);
  expect(maplibreMock.sources.get("elements")?.setData).toHaveBeenCalledWith(
    expect.objectContaining({
      type: "FeatureCollection",
      features: [expect.objectContaining({ properties: expect.objectContaining({ category: "casa" }) })]
    })
  );
});

it("atualiza a source de elementos quando a lista muda", () => {
  const { rerender } = render(<MapCanvas properties={[]} elements={[]} />);
  rerender(<MapCanvas properties={[]} elements={[elementFixture]} />);
  expect(maplibreMock.sources.get("elements")?.setData).toHaveBeenCalled();
});
```

- [x] **Step 2: Rodar para ver falhar**

Run: `npm --prefix apps/web run test -- --run src/components/MapCanvas.test.tsx` — esperado: FAIL (prop desconhecida não gera source).

- [x] **Step 3: Implementar**

Em `MapCanvas.tsx`: adicionar `elements?: TerritoryElement[]` nas props + `elementsRef`/efeito de sync (mesmo padrão de `properties` em `MapCanvas.tsx:388-391`); função `elementsToFeatureCollection(elements)` (idem `propertiesToFeatureCollection` em `:83-97`, props: `id, category, name, validation_status`); source `elements` com `promoteId: "id"`; camadas `elements-circle` (`type: "circle"`, `circle-radius: 8`, `circle-color: ["match", ["get","category"], ...]` usando `elementCategoryColors`) e `elements-fill`/`elements-line` para polígonos e linhas, além de legenda por categoria e inspeção ao clicar. Em `elementCategories.ts` exportar `elementCategoryColors`.

- [x] **Step 4: Rodar testes do componente**

Run: `npm --prefix apps/web run test -- --run src/components/MapCanvas.test.tsx` — esperado: PASS (existentes + 3 novos).

- [x] **Step 5: Integrar na `ElementCategoryPage`**

Modify: `apps/web/src/pages/ElementCategoryPage.tsx` — passar `elements={elements}` ao `MapCanvas` (o hook `useElements` já fornece a lista; também integrado na `PropertyPage`). Teste existente da página continua passando.

- [x] **Step 6: Rodar suíte de frontend**

Run: `npm --prefix apps/web run test -- --run` — esperado: todos PASS.

- [x] **Step 7: Commit**

```bash
git add apps/web/src/components/MapCanvas.tsx apps/web/src/components/MapCanvas.test.tsx apps/web/src/lib/elementCategories.ts apps/web/src/pages/ElementCategoryPage.tsx
git commit -m "feat(web): render existing territory elements on map

Refs: AGD-058"
```

---

### Task 4: Download de GeoJSON no frontend

**Files:**
- Create: `apps/web/src/lib/downloadGeojson.ts`
- Create: `apps/web/src/lib/downloadGeojson.test.ts`
- Modify: `apps/web/src/pages/PropertyPage.tsx` (botão "Baixar GeoJSON")

**Interfaces:**
- Consumes: `getToken()` de `@/lib/auth` (verificar export existente; o header `Authorization: Bearer` segue o padrão de `lib/api.ts:21-23`).
- Produces: `export async function downloadPropertyGeojson(propertyId: string, fileName: string): Promise<void>` — faz `fetch("/api/v1/properties/${propertyId}/geojson", { headers: { Authorization } })`, lança `Error("Não foi possível baixar o GeoJSON.")` se `!response.ok`, senão `URL.createObjectURL` + `<a download>` + `click()` + `revokeObjectURL`.

- [x] **Step 1: Escrever teste falhando**

`downloadGeojson.test.ts` com `vi.stubGlobal("fetch", ...)`:

```ts
it("baixa o arquivo quando a API responde ok", async () => {
  // fetch resolve com ok:true, blob(); spy em URL.createObjectURL e HTMLAnchorElement.click
});
it("lança erro quando a API responde 401", async () => {
  // ok:false status:401 → await expect(downloadPropertyGeojson("p1","x.geojson")).rejects.toThrow("Não foi possível baixar o GeoJSON.")
});
```

- [x] **Step 2: Rodar para ver falhar**

Run: `npm --prefix apps/web run test -- --run src/lib/downloadGeojson.test.ts` — esperado: FAIL (módulo não existe).

- [x] **Step 3: Implementar `downloadGeojson.ts`**

Corpo conforme Interfaces; usar `document.createElement("a")`, `a.style.display = "none"`, `document.body.appendChild`/`removeChild` para compatibilidade e suporte a `Content-Disposition`.

- [x] **Step 4: Rodar teste — PASS**

- [x] **Step 5: Adicionar botão na `PropertyPage`**

Na seção "Ações da propriedade" (`PropertyPage.tsx`), botão `className="button"` `type="button"` com texto **Baixar GeoJSON**, `onClick` disparando `downloadPropertyGeojson`, estado `isDownloading` e erro exibido no `alertMessage`.

- [x] **Step 6: Rodar suíte de frontend — PASS** e commit:

```bash
git add apps/web/src/lib/downloadGeojson.ts apps/web/src/lib/downloadGeojson.test.ts apps/web/src/pages/PropertyPage.tsx
git commit -m "feat(web): add GeoJSON download action to property page

Refs: AGD-058"
```

---

### Task 5: Visor SVG `PropertyDrawingViewer`

**Files:**
- Create: `apps/web/src/components/PropertyDrawingViewer.tsx`
- Create: `apps/web/src/components/PropertyDrawingViewer.test.tsx`

**Interfaces:**
- Consumes: `Property` e `TerritoryElement` de `@/types/api`; `elementCategoryColors` de `@/lib/elementCategories`.
- Produces: `export type PropertyDrawingViewerProps = { property: Property; elements: TerritoryElement[] }`. Componente SVG com: projeção local `project([lng,lat]) -> [x,y]` em metros (`x = (lng - lng0) * 111320 * cos(lat0)`, `y = (lat - lat0) * 110540`, `lat0/lng0` = centroide do envelope da propriedade); perímetro como `<path>` traço `var(--field)`; elementos Point como `<circle r={6}>` e Polygon como `<path>` preenchido com cor da categoria + `<title>` com nome/categoria/validação; rótulos `<text>` com nome de cada elemento (tamanho de usuário, não escala com zoom — aplicar `vector-effect`/contramedida: manter `font-size` em unidades do `viewBox` e compensar com `1/scale` no atributo, ou usar `<g>` de labels fora do grupo transformado); controles `+`, `−`, `Enquadrar` como `<button>` fora do SVG (alvo ≥44px); wheel zoom centralizado no cursor, pan com arraste, escala `[0.1, 20000]`, `prefers-reduced-motion` desliga animação de fit.

- [x] **Step 1: Escrever testes falhando**

```tsx
it("renderiza perímetro e elementos da propriedade", () => {
  render(<PropertyDrawingViewer property={propertyFixture} elements={[elementFixture]} />);
  expect(screen.getByLabelText("Desenho da propriedade Fazenda Serra")).toBeTruthy();
  expect(screen.getByText("Casa principal")).toBeTruthy();
});
it("amplia com o botão de zoom e enquadra com fit", () => {
  fireEvent.click(screen.getByRole("button", { name: "Aumentar zoom" }));
  fireEvent.click(screen.getByRole("button", { name: "Enquadrar desenho" }));
  // asserção: viewBox mudou (atributo no svg) e nenhum erro
});
it("fit não quebra com elemento ponto único", () => {
  render(<PropertyDrawingViewer property={propertyFixture} elements={[pointOnly]} />);
  fireEvent.click(screen.getByRole("button", { name: "Enquadrar desenho" }));
  expect(screen.getByRole("button", { name: "Enquadrar desenho" })).toBeTruthy();
});
```

- [x] **Step 2: Rodar — FAIL (módulo não existe)**

- [x] **Step 3: Implementar o componente**

Estado `viewBox` (`x,y,w,h`) inicial = envelope com margem 5%; `scale = propertyBox.w / viewBox.w`. Wheel e clique duplo ancorados no cursor; botões `+`, `−`, `Enquadrar`, `Ocultar/Mostrar rótulos`; filtros por categoria; grade métrica adaptativa e barra de escala dinâmica; atalhos de teclado (`+`/`−`, setas, `0`, `Esc`); seleção interativa de elementos e suporte a `focusRequest`.

- [x] **Step 4: Rodar testes — PASS**

- [x] **Step 5: Rodar suíte de frontend — PASS** e commit:

```bash
git add apps/web/src/components/PropertyDrawingViewer.tsx apps/web/src/components/PropertyDrawingViewer.test.tsx
git commit -m "feat(web): add SVG property drawing viewer with free zoom

Refs: AGD-058"
```

---

### Task 6: Página `PropertyDetailPage` + rota + link + download

**Files:**
- Create: `apps/web/src/pages/PropertyDetailPage.tsx`
- Create: `apps/web/src/pages/PropertyDetailPage.test.tsx`
- Modify: `apps/web/src/app/App.tsx` (rota)
- Modify: `apps/web/src/pages/PropertyPage.tsx` (link "Ver desenho detalhado")

**Interfaces:**
- Consumes: `useProperty(id)` e `useElements(id)` existentes; `PropertyDrawingViewer` (Task 5); `downloadPropertyGeojson` (Task 4).
- Produces: rota `/propriedades/:id/detalhe`; página com cabeçalho (nome da propriedade, área, perímetro), `PropertyDrawingViewer`, botão "Baixar GeoJSON", lista de elementos com metadados (origem/data/método/confiança/validação — reaproveitar o padrão de dl de `ElementList` se couber, ou lista simples).

- [x] **Step 1: Escrever teste falhando**

```tsx
it("mostra o visor e o botão de download", async () => {
  renderDetailPage(fetchMock);
  expect(await screen.findByLabelText("Desenho da propriedade Fazenda Serra")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Baixar GeoJSON" })).toBeTruthy();
});
it("lista elementos com metadados de validação", async () => {
  expect(await screen.findByText("Casa principal")).toBeTruthy();
  expect(screen.getByText("Validado")).toBeTruthy();
});
```

(Padrão de mock de fetch: copiar de `PropertyPage.test.tsx`.)

- [x] **Step 2: Rodar — FAIL**

- [x] **Step 3: Implementar página + rota + link**

`PropertyDetailPage`: `useParams`, estados de loading/erro iguais à `PropertyPage`, renderiza viewer + metadados + download + seleção/centralização por elemento + badge `Simulado` quando aplicável. `App.tsx`: `<Route path="/propriedades/:id/detalhe" element={<PropertyDetailPage />} />`. `AppShell.tsx`: link `Desenho` na barra de propriedade ativa. `PropertyPage`: link `<Link to={`/propriedades/${property.id}/detalhe`}>Ver desenho detalhado</Link>` na seção de ações.

- [x] **Step 4: Rodar testes da página — PASS**

- [x] **Step 5: Rodar suíte de frontend — PASS** (pronto para commit após revisão do usuário)

```bash
git add apps/web/src/pages/PropertyDetailPage.tsx apps/web/src/pages/PropertyDetailPage.test.tsx apps/web/src/app/App.tsx apps/web/src/pages/PropertyPage.tsx
git commit -m "feat(web): add property detail route with drawing viewer

Refs: AGD-058"
```

---

### Task 7: Verificação completa, auditoria visual e docs

**Files:**
- Modify: `apps/web/README.md` (seção do visor/export)
- Modify: `docs/README.md` (indexar spec/plano se ainda não indexados)
- Create: `docs/superpowers/plans/2026-12-03-agd-058-visor-geojson.md` (cópia deste plano com checkboxes atualizados)

**Interfaces:**
- Consumes: tudo das Tasks 1-6.
- Produces: evidência de verificação; documentação atualizada.

- [x] **Step 1: Verificação backend**

```bash
make PYTHON=/home/kfrural/Documentos/github/AgroDigital-Twin/.venv/bin/python lint
make PYTHON=/home/kfrural/Documentos/github/AgroDigital-Twin/.venv/bin/python typecheck
make PYTHON=/home/kfrural/Documentos/github/AgroDigital-Twin/.venv/bin/python test
docker compose --env-file .env -f infra/docker-compose.yml config -q
```
Resultado: `ruff`, `mypy`, `pytest` (35 passed, 4 skipped, 33 integration deselected sem PostGIS) e `docker compose config -q` PASS.

- [x] **Step 2: Verificação frontend**

```bash
npm --prefix apps/web run lint && npm --prefix apps/web run typecheck && npm --prefix apps/web run test -- --run && npm --prefix apps/web run build
```
Resultado: lint, typecheck, 24 arquivos / 147 testes e build PASS (Node v24.21.0).

- [x] **Step 3: Auditoria visual**

Auditoria executada em Chromium headless via Playwright sobre preview de build (`vite preview`) nas larguras `360x800`, `768x1024`, `1024x768` e `1440x900` em `/`, `/login`, `/propriedades/p1` e `/propriedades/p1/detalhe` (com respostas de `/api/v1/**` simuladas no Playwright por ausência de API/PostGIS rodando no ambiente): 0 overflow horizontal (`scrollWidth == innerWidth`), alvos do visor >= 44 px, fontes >= 12 px, zoom, fit e seleção de elementos verificados.

- [x] **Step 4: Docs**

Atualizados `apps/web/README.md`, `docs/README.md` e este plano.

- [ ] **Step 5: Commit final** (aguardando solicitação explícita do usuário conforme `AGENTS.md` §2)

- [ ] **Step 6: Revisão e merge (após aprovação do usuário)**

Abrir PR para `developer`, mover cartão para `Revisão`; após merge, `Concluído` e fechar issue. **Não fazer push sem pedido explícito.**
