# Gestão de Propriedades Ponta a Ponta Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** entregar login, cadastro, listagem filtrável, detalhe, edição de metadados/geometria e exclusão de propriedades com contrato único entre React e FastAPI.

**Architecture:** o backend continua dono do cálculo de área/perímetro e da inferência territorial; o frontend passa a enviar token Bearer e a consumir `snake_case` sem conversões ad-hoc. A edição de vértices reusa a instância do MapLibre e envia o GeoJSON resultante para um endpoint dedicado.

**Tech Stack:** FastAPI, SQLAlchemy 2, PostGIS, Pydantic, pytest; React, TypeScript, Vite, React Query, MapLibre, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-28-gestao-propriedades-design.md`

## Global Constraints

- Geometrias em SRID 4326; área e perímetro calculados em UTM antes de virar hectares e metros.
- `GET /properties` retorna array simples; paginação é `limit`/`offset`, sem envelope de cursor nesta issue.
- Atividades usam códigos `agricultura`, `pecuaria`, `mista`, `hortifruti`; rótulos antigos são normalizados no frontend.
- `PUT /geometry` preserva município/UF/módulo fiscal e não cria novas inferências.
- Exclusão é física, restrita a `owner_id`, com confirmação na UI.
- Sem comentários no código; sem credenciais reais; documentação em português do Brasil.
- Comandos Python usam `PYTHON=.venv/bin/python`; comandos web usam `npm --prefix apps/web`.

## Review Focus

- Usuário sem token: a UI não deve fingir que carregou dados; deve exibir erro com caminho para login.
- Geometria inválida enviada ao backend: deve retornar 422, não 500.
- Propriedade de outro usuário: toda mutação e leitura deve retornar 404.
- Edição de vértices: incluir, remover e arrastar não pode recriar o mapa nem alterar overlays.
- Mudança de geometria: área, perímetro e classe devem ser recalculados sem apagar inferências antigas.

---

### Task 1: Contrato e mutações da API

**Files:**
- Modify: `apps/api/src/agrodigital/schemas.py`
- Modify: `apps/api/src/agrodigital/routers/properties.py`
- Test: `apps/api/tests/integration/test_property_management.py`

**Interfaces:**
- Consumes: `PropertyCreate`, `PropertyRead`, `get_owned_property`, `validate_polygon`, `area_hectares`, `perimeter_meters`.
- Produces: `PropertyUpdate`, `PropertyGeometryUpdate`, `PATCH /properties/{id}`, `PUT /properties/{id}/geometry`, `DELETE /properties/{id}`, filtros `name`, `municipality`, `state`, `size_class`, `limit`, `offset`.

- [ ] **Step 1: escrever testes RED para filtros, PATCH, PUT, DELETE e 422**

```python
def test_list_properties_filters_by_name_and_state(client, auth_headers, property_factory):
    response = client.get("/api/v1/properties?name=Serra&state=MG", headers=auth_headers)
    assert response.status_code == 200
    assert all("Serra" in item["name"] and item["state"] == "MG" for item in response.json())

def test_patch_property_updates_metadata(client, auth_headers, property_factory):
    response = client.patch(f"/api/v1/properties/{property_id}", json={"name": "Novo nome"}, headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["name"] == "Novo nome"

def test_put_geometry_recalculates_area_and_preserves_municipality(client, auth_headers, property_factory):
    response = client.put(f"/api/v1/properties/{property_id}/geometry", json={"geometry": POLYGON}, headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["area_ha"] != original_area
    assert response.json()["municipality"] == original_municipality

def test_invalid_geometry_returns_422(client, auth_headers, property_factory):
    response = client.put(f"/api/v1/properties/{property_id}/geometry", json={"geometry": {"type": "Polygon", "coordinates": []}}, headers=auth_headers)
    assert response.status_code == 422

def test_delete_property_is_owner_scoped(client, auth_headers, other_user_property_id):
    assert client.delete(f"/api/v1/properties/{other_user_property_id}", headers=auth_headers).status_code == 404
```

- [ ] **Step 2: rodar os testes e confirmar RED**

Run: `PYTHON=.venv/bin/python -m pytest apps/api/tests/integration/test_property_management.py -v`
Expected: falha por rotas ou schemas ausentes.

- [ ] **Step 3: implementar schemas e rotas**

Adicionar `PropertyUpdate` com `name`, `municipality`, `state`, `activities`, `geometry_source`, `validation_status`, todos opcionais e validados. Adicionar `PropertyGeometryUpdate` com `geometry: GeometryPayload` restrito a `Polygon`. Implementar as rotas reaproveitando `get_owned_property`, preenchendo `created_by` no POST e `updated_by` nas mutações, convertendo `ValueError` de geometria em `HTTPException(422)` e aplicando filtros/offset antes da ordenação existente.

- [ ] **Step 4: rodar os testes e confirmar GREEN**

Run: `PYTHON=.venv/bin/python -m pytest apps/api/tests/integration/test_property_management.py -v`
Expected: todos passam.

- [ ] **Step 5: commit**

```bash
git add apps/api/src/agrodigital/schemas.py apps/api/src/agrodigital/routers/properties.py apps/api/tests/integration/test_property_management.py
git commit -m "feat(api): completar CRUD de propriedades" -m "Refs: AGD-051"
```

### Task 2: Cliente HTTP autenticado e contrato do frontend

**Files:**
- Create: `apps/web/src/lib/auth.ts`
- Modify: `apps/web/src/lib/api.ts`
- Modify: `apps/web/src/types/api.ts`
- Test: `apps/web/src/lib/api.test.ts`, `apps/web/src/lib/auth.test.ts`

**Interfaces:**
- Consumes: `ApiError`.
- Produces: `TOKEN_KEY`, `getToken()`, `setToken(token: string)`, `clearToken()`, `apiGet`, `apiPost`, `apiPatch`, `apiPut`, `apiDelete`, `BASE_URL = "http://localhost:8000/api/v1"`.

- [ ] **Step 1: escrever testes RED**

```typescript
it("enviar token Bearer nas requisições autenticadas", async () => {
  setToken("token-teste");
  await apiGet("/properties");
  expect(fetch).toHaveBeenCalledWith("http://localhost:8000/api/v1/properties", expect.objectContaining({
    headers: expect.objectContaining({ Authorization: "Bearer token-teste" })
  }));
});

it("remove o token ao sair", () => {
  setToken("token-teste");
  clearToken();
  expect(getToken()).toBeNull();
});
```

- [ ] **Step 2: rodar os testes e confirmar RED**

Run: `npm --prefix apps/web test -- --run src/lib/api.test.ts src/lib/auth.test.ts`
Expected: falha por módulos/funções ausentes.

- [ ] **Step 3: implementar auth e helpers**

Usar `sessionStorage`; `apiRequest` centraliza `Accept`, `Content-Type` quando houver corpo e `Authorization`; login usa `URLSearchParams` em `/auth/token`.

- [ ] **Step 4: rodar os testes e confirmar GREEN**

Run: `npm --prefix apps/web test -- --run src/lib/api.test.ts src/lib/auth.test.ts`
Expected: todos passam.

- [ ] **Step 5: commit**

```bash
git add apps/web/src/lib/auth.ts apps/web/src/lib/api.ts apps/web/src/types/api.ts apps/web/src/lib/auth.test.ts apps/web/src/lib/api.test.ts
git commit -m "feat(web): autenticar chamadas da API" -m "Refs: AGD-051"
```

### Task 3: Hooks, contrato snake_case e login

**Files:**
- Modify: `apps/web/src/hooks/useProperties.ts`
- Create: `apps/web/src/hooks/useProperty.ts`
- Modify: `apps/web/src/pages/LoginPage.tsx`
- Modify: `apps/web/src/components/AppShell.tsx`
- Test: `apps/web/src/pages/LoginPage.test.tsx`, `apps/web/src/hooks/useProperties.test.tsx`

**Interfaces:**
- Consumes: `apiGet`, `apiPost`, `getToken`, `setToken`, `clearToken`.
- Produces: `useProperties(filters?)`, `useProperty(id)`, `useCreateProperty`, `useUpdateProperty`, `useDeleteProperty`, `login(email, password)`.

- [ ] **Step 1: escrever testes RED**

```typescript
it("faz login e grava o token", async () => {
  fetch.mockResolvedValueOnce(jsonResponse({ access_token: "abc", token_type: "bearer" }));
  render(<LoginPage />);
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "user@example.com" } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "senha123" } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  await waitFor(() => expect(getToken()).toBe("abc"));
});
```

- [ ] **Step 2: rodar os testes e confirmar RED**

Run: `npm --prefix apps/web test -- --run src/pages/LoginPage.test.tsx src/hooks/useProperties.test.tsx`
Expected: falha por submit vazio e contrato antigo.

- [ ] **Step 3: implementar hooks e login**

Normalizar `area_ha`, `perimeter_m`, `property_id`, `observed_at` e atividades no limite do hook. Invalidar `["properties"]` após mutações. Login navega para `/` e exibe erro da API quando houver.

- [ ] **Step 4: rodar os testes e confirmar GREEN**

Run: `npm --prefix apps/web test -- --run src/pages/LoginPage.test.tsx src/hooks/useProperties.test.tsx`
Expected: todos passam.

- [ ] **Step 5: commit**

```bash
git add apps/web/src/hooks apps/web/src/pages/LoginPage.tsx apps/web/src/components/AppShell.tsx
git commit -m "feat(web): conectar login e hooks de propriedade" -m "Refs: AGD-051"
```

### Task 4: Cadastro e listagem filtrável

**Files:**
- Create: `apps/web/src/components/PropertyList.tsx`
- Modify: `apps/web/src/components/PropertyForm.tsx`
- Modify: `apps/web/src/pages/HomePage.tsx`
- Test: `apps/web/src/components/PropertyList.test.tsx`, `apps/web/src/pages/HomePage.test.tsx`

**Interfaces:**
- Consumes: `useProperties`, `useCreateProperty`, `Property`, mock de MapLibre com `clickCallbacks` no teste.
- Produces: `PropertyList({ properties, filters, onFilterChange })`, `PropertyFormValues` com `name`, `activities`, `geometrySource`, `perimeterPoints`.

- [ ] **Step 1: escrever testes RED**

```typescript
it("filtra propriedades por nome", () => {
  render(<PropertyList properties={properties} filters={filters} onFilterChange={onFilterChange} />);
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Serra" } });
  expect(onFilterChange).toHaveBeenCalledWith(expect.objectContaining({ name: "Serra" }));
});

it("envia geometria desenhada ao salvar", async () => {
  render(<HomePage />);
  for (const point of [[-43.9, -19.9], [-43.8, -19.9], [-43.8, -19.8]]) {
    act(() => maplibreMock.clickCallbacks[0]({ lngLat: { lng: point[0], lat: point[1] } }));
  }
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Fazenda Serra" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar propriedade" }));
  await waitFor(() => expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining("/properties"),
    expect.objectContaining({ method: "POST", body: expect.stringContaining("Polygon") })
  ));
});
```

- [ ] **Step 2: rodar os testes e confirmar RED**

Run: `npm --prefix apps/web test -- --run src/components/PropertyList.test.tsx src/pages/HomePage.test.tsx`
Expected: falha por componente ausente e submit ainda no-op.

- [ ] **Step 3: implementar lista, filtros e submit**

`PropertyList` renderiza links para `/propriedades/:id`. `PropertyForm` usa códigos de atividade e campo `geometrySource` com opções `user_drawing` e `survey`. `HomePage` bloqueia submit com menos de três vértices, mostra erro da mutation e limpa o rascunho após sucesso.

- [ ] **Step 4: rodar os testes e confirmar GREEN**

Run: `npm --prefix apps/web test -- --run src/components/PropertyList.test.tsx src/pages/HomePage.test.tsx`
Expected: todos passam.

- [ ] **Step 5: commit**

```bash
git add apps/web/src/components/PropertyList.tsx apps/web/src/components/PropertyForm.tsx apps/web/src/pages/HomePage.tsx
git commit -m "feat(web): cadastrar e listar propriedades" -m "Refs: AGD-051"
```

### Task 5: Edição de vértices no mapa

**Files:**
- Modify: `apps/web/src/components/MapCanvas.tsx`
- Modify: `apps/web/src/components/MapCanvas.test.tsx`
- Modify: `apps/web/src/styles.css`

**Interfaces:**
- Consumes: `GeoJsonGeometry`, `BaseLayerMode`, `getSatelliteTileUrl`.
- Produces: `MapCanvasProps` com `initialGeometry?`, `editable?` e `onPolygonChange?`; marcadores draggables por vértice; botões `Remover vértice N` e `Desfazer`; mock de MapLibre com `dragEndCallbacks`.

- [ ] **Step 1: escrever testes RED**

```typescript
it("carrega geometria inicial e permite remover um vértice", () => {
  render(<MapCanvas properties={[]} editable initialGeometry={POLYGON} onPolygonChange={onChange} />);
  fireEvent.click(screen.getByRole("button", { name: "Remover vértice 2" }));
  expect(onChange).toHaveBeenCalledWith(expect.arrayContaining([POLYGON_COORDINATES[0]]));
});

it("arrastar um vértice atualiza a geometria sem recriar o mapa", () => {
  render(<MapCanvas properties={[]} editable initialGeometry={POLYGON} onPolygonChange={onChange} />);
  act(() => maplibreMock.dragEndCallbacks[1]());
  expect(onChange).toHaveBeenCalled();
  expect(maplibreMock.mapRemove).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: rodar os testes e confirmar RED**

Run: `npm --prefix apps/web test -- --run src/components/MapCanvas.test.tsx`
Expected: falha por props e botões ausentes.

- [ ] **Step 3: implementar edição**

Inicializar `draftPoints` a partir de `initialGeometry` quando `editable`; criar `Marker({ draggable: true })` por vértice; no `dragend`, atualizar índice correspondente; manter botões de remoção e desfazer fora do canvas; preservar satélite e overlays.

- [ ] **Step 4: rodar os testes e confirmar GREEN**

Run: `npm --prefix apps/web test -- --run src/components/MapCanvas.test.tsx`
Expected: todos passam.

- [ ] **Step 5: commit**

```bash
git add apps/web/src/components/MapCanvas.tsx apps/web/src/components/MapCanvas.test.tsx apps/web/src/styles.css
git commit -m "feat(web): editar vértices do perímetro" -m "Refs: AGD-051"
```

### Task 6: Detalhe, edição e exclusão

**Files:**
- Modify: `apps/web/src/pages/PropertyPage.tsx`
- Test: `apps/web/src/pages/PropertyPage.test.tsx`

**Interfaces:**
- Consumes: `useProperty`, `useUpdateProperty`, `useDeleteProperty`, `MapCanvas`, `PropertyForm`.
- Produces: página com formulário de metadados, editor de geometria, confirmação de exclusão em duas etapas e navegação para `/` após excluir.

- [ ] **Step 1: escrever testes RED**

```typescript
it("carrega detalhe da API pelo id", async () => {
  render(<MemoryRouter initialEntries={["/propriedades/123"]}><Routes><Route path="/propriedades/:id" element={<PropertyPage />} /></Routes></MemoryRouter>);
  await waitFor(() => expect(screen.getByText("Fazenda Serra")).toBeInTheDocument());
});

it("exige confirmação antes de excluir", async () => {
  render(
    <MemoryRouter initialEntries={["/propriedades/123"]}>
      <Routes>
        <Route path="/propriedades/:id" element={<PropertyPage />} />
      </Routes>
    </MemoryRouter>
  );
  await screen.findByText("Fazenda Serra");
  fireEvent.click(screen.getByRole("button", { name: "Excluir propriedade" }));
  expect(screen.getByRole("button", { name: "Confirmar exclusão" })).toBeInTheDocument();
});
```

- [ ] **Step 2: rodar os testes e confirmar RED**

Run: `npm --prefix apps/web test -- --run src/pages/PropertyPage.test.tsx`
Expected: falha porque a página usa a lista local e não tem exclusão.

- [ ] **Step 3: implementar página**

Buscar por id com `useProperty`; enviar PATCH no submit do formulário; enviar PUT com a geometria editada; confirmar exclusão em duas etapas e navegar para `/`.

- [ ] **Step 4: rodar os testes e confirmar GREEN**

Run: `npm --prefix apps/web test -- --run src/pages/PropertyPage.test.tsx`
Expected: todos passam.

- [ ] **Step 5: commit**

```bash
git add apps/web/src/pages/PropertyPage.tsx apps/web/src/pages/PropertyPage.test.tsx
git commit -m "feat(web): editar e excluir propriedade" -m "Refs: AGD-051"
```

### Task 7: Documentação e verificação final

**Files:**
- Modify: `apps/web/README.md`
- Modify: `docs/architecture/api.md`
- Modify: `docs/operations/configuracao.md`
- Modify: `docs/operations/execucao-e-testes.md`
- Modify: `docs/README.md`
- Modify: `docs/project/kanban.md`
- Modify: `docs/superpowers/specs/2026-11-28-gestao-propriedades-design.md`

**Interfaces:**
- Consumes: todas as tasks anteriores.
- Produces: documentação do fluxo completo e evidence de verificação.

- [ ] **Step 1: atualizar documentação**

Descrever login, base da API, filtros, edição de vértices, exclusão física e limitações de inferência. Registrar o estado real do board para `AGD-051`.

- [ ] **Step 2: verificar backend e frontend**

Run: `PYTHON=.venv/bin/python make lint typecheck test && npm --prefix apps/web run lint && npm --prefix apps/web run typecheck && npm --prefix apps/web test -- --run && npm --prefix apps/web run build`
Expected: tudo passa; aviso de chunk grande é conhecido.

- [ ] **Step 3: commit**

```bash
git add apps/web/README.md docs/architecture/api.md docs/operations docs/README.md docs/project/kanban.md docs/superpowers/specs/2026-11-28-gestao-propriedades-design.md
git commit -m "docs: documentar gestão de propriedades" -m "Refs: AGD-051"
```

### Correções após a revisão final

- [x] Rejeitar `null` explícito em campos obrigatórios do `PATCH`, manter campos opcionais anuláveis e cobrir ambos com testes de integração.
- [x] Fazer `DELETE /properties/{id}` remover elementos, indicadores e alertas dependentes com `passive_deletes`.
- [x] Expor `size_class` no filtro da listagem e alinhar `.env.example` com a base padrão documentada.
- [x] Carregar a geometria existente no estado do `PropertyPage`, rejeitar vértice consecutivo idêntico e manter um único alerta por página.
- [x] Tratar `401` com limpeza do token e link para `/login`, e cobrir erros de carregamento e da mutation no `HomePage`.
- [x] Ajustar o mock de `dragend` do `MapCanvas.test.tsx` para remover callbacks dos marcadores descartados.
- [x] Reverificar: `make lint`, `make typecheck`, `make test`, integração com PostGIS (`23 passed`), lint/typecheck/teste (`54 passed`)/build da web e Compose com `--env-file`. O `config -q` sem `--env-file` falha no worktree por variáveis obrigatórias ausentes.
