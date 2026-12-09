# AGD-059 - Experiência da propriedade orientada a dados: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Login leva a uma galeria de propriedades em cards; abrir uma propriedade alterna entre mapa e desenho; topografia, vegetação e água vêm de fontes públicas com procedência, cache e falhas explícitas.

**Architecture:** A galeria vira a entrada autenticada e a criação ganha rota própria. A propriedade passa a ser um workspace com abas controladas por query string. O backend adiciona um snapshot de terreno por propriedade, alimentado por Open-Meteo Elevation e OpenStreetMap via Overpass, com conversão para GeoJSON e cache persistente.

**Tech Stack:** FastAPI, SQLAlchemy, PostGIS, Alembic, httpx, React, React Router, TanStack Query, Zod, MapLibre, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-propriedade-orientada-a-dados-design.md`

## Global Constraints

- Nenhum dado externo pode ser inventado; ausência de feição é diferente de falha.
- Toda resposta externa deve carregar origem, data, método, validação e limitações.
- Geometrias permanecem SRID 4326; áreas e perímetros continuam calculados pela API.
- Não adicionar dependências novas.
- Sem comentários no código; identificadores em inglês; textos em pt-BR.
- Não afirmar diagnóstico, produtividade ou condição real não observada.
- Não commitar em `main`; branch `feature/AGD-059-propriedade-orientada-a-dados`; commits com `Refs: AGD-059`.
- Ao final: merge em `developer`, card AGD-059 em `Concluído`, branch apagada, sem push para `main`.

## Review Focus

- Open-Meteo indisponível: a interface deve mostrar `indisponível` e nunca elevar tudo a zero.
- Overpass saturado ou sem feições: a interface deve diferenciar `partial` de "sem vegetação/água".
- Propriedade de outro usuário: o endpoint de terreno deve responder 404, não vazar dados.
- Snapshot expirado com falha de atualização: deve devolver o snapshot anterior com `stale: true`.
- Way OSM aberto ou com menos de três pontos: deve virar LineString, não Polygon inválido.

---

### Task 1: Transformações puras de terreno

**Files:**
- Create: `apps/api/src/agrodigital/services/terrain.py`
- Test: `apps/api/tests/test_terrain_service.py`

**Interfaces:**
- Produces: `build_overpass_query(bbox: tuple[float, float, float, float]) -> str`
- Produces: `osm_to_geojson(elements: list[dict[str, Any]]) -> dict[str, Any]`
- Produces: `summarize_elevation(samples: list[dict[str, Any]]) -> dict[str, Any] | None`
- Produces: `bbox_from_geometry(geometry: dict[str, Any]) -> tuple[float, float, float, float] | None`

- [x] **Step 1: Write failing service tests**

```python
def test_osm_to_geojson_converts_node_and_closed_way():
    result = osm_to_geojson([
        {"type": "node", "id": 1, "lat": -20.9, "lon": -42.8, "tags": {"natural": "water"}},
        {"type": "way", "id": 2, "geometry": [
            {"lat": -20.9, "lon": -42.8}, {"lat": -20.9, "lon": -42.7},
            {"lat": -20.8, "lon": -42.7}, {"lat": -20.9, "lon": -42.8},
        ], "tags": {"natural": "wood"}},
    ])
    assert [feature["geometry"]["type"] for feature in result["features"]] == ["Point", "Polygon"]
    assert result["features"][1]["properties"]["osm_id"] == 2

def test_osm_to_geojson_keeps_open_way_as_linestring():
    result = osm_to_geojson([
        {"type": "way", "id": 3, "geometry": [
            {"lat": -20.9, "lon": -42.8}, {"lat": -20.9, "lon": -42.7},
        ], "tags": {"waterway": "stream"}},
    ])
    assert result["features"][0]["geometry"]["type"] == "LineString"

def test_summarize_elevation_returns_none_without_samples():
    assert summarize_elevation([]) is None

def test_summarize_elevation_calculates_relief():
    result = summarize_elevation([
        {"longitude": -42.8, "latitude": -20.9, "elevation_m": 402.0},
        {"longitude": -42.7, "latitude": -20.9, "elevation_m": 443.0},
    ])
    assert result["min_elevation_m"] == 402.0
    assert result["max_elevation_m"] == 443.0
    assert result["relief_m"] == 41.0
```

- [x] **Step 2: Run tests and confirm failure**

Run: `PYTHONPATH=apps/api/src .venv/bin/python -m pytest apps/api/tests/test_terrain_service.py -q`
Expected: collection error because `agrodigital.services.terrain` does not exist.

- [x] **Step 3: Implement the pure functions**

`build_overpass_query` includes vegetation tags (`natural=wood`, `natural=scrub`, `landuse=forest`) and water tags (`natural=water`, `waterway`) in the bbox, with `out tags geom meta;`. `osm_to_geojson` emits Point for nodes, Polygon for closed ways with at least four coordinates, LineString for other ways, and skips relations. `summarize_elevation` returns min, max, mean, relief and samples, rounded to two decimals where applicable. `bbox_from_geometry` reads polygon exterior coordinates and returns `(min_lon, min_lat, max_lon, max_lat)`.

- [x] **Step 4: Run tests and confirm pass**

Run: `PYTHONPATH=apps/api/src .venv/bin/python -m pytest apps/api/tests/test_terrain_service.py -q`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/api/src/agrodigital/services/terrain.py apps/api/tests/test_terrain_service.py
git commit -m "feat(api): add terrain geojson transforms" -m "Refs: AGD-059"
```

---

### Task 2: Cache de terreno e configuração

**Files:**
- Modify: `apps/api/src/agrodigital/models.py`
- Modify: `apps/api/src/agrodigital/config.py`
- Create: `apps/api/migrations/versions/0002_terrain_snapshots.py`
- Test: `apps/api/tests/test_terrain_cache.py`

**Interfaces:**
- Produces: `TerrainSnapshot` model with `id`, `property_id`, `payload: dict`, `fetched_at`, `expires_at`
- Produces: settings `terrain_elevation_url`, `terrain_overpass_url`, `terrain_http_timeout_seconds`, `terrain_cache_hours`
- Consumes: `Base` and `AuditMixin` from `agrodigital.models`

- [x] **Step 1: Write failing model test**

```python
def test_terrain_snapshot_has_property_and_expiry():
    snapshot = TerrainSnapshot(property_id=uuid4(), payload={"status": "ok"})
    assert snapshot.property_id is not None
    assert snapshot.payload["status"] == "ok"
    assert TerrainSnapshot.__tablename__ == "terrain_snapshots"
```

- [x] **Step 2: Run test and confirm failure**

Run: `PYTHONPATH=apps/api/src .venv/bin/python -m pytest apps/api/tests/test_terrain_cache.py -q`
Expected: FAIL because `TerrainSnapshot` is not defined.

- [x] **Step 3: Add model, settings and migration**

Use `JSONB` from `sqlalchemy.dialects.postgresql`, `Uuid`, `DateTime(timezone=True)` and a unique index on `property_id`. The migration creates `terrain_snapshots` with FK cascade to `properties` and `expires_at` indexed. Defaults in `Settings`: elevation URL `https://api.open-meteo.com/v1/elevation`, Overpass URL `https://overpass-api.de/api/interpreter`, timeout `10`, cache hours `24`.

- [x] **Step 4: Verify migration parses**

Run: `PYTHONPATH=apps/api/src .venv/bin/python -m pytest apps/api/tests/test_terrain_cache.py -q`
Expected: PASS.
Run: `PYTHONPATH=apps/api/src .venv/bin/python -c "import agrodigital.models"`
Expected: exit 0.

- [x] **Step 5: Commit**

```bash
git add apps/api/src/agrodigital/models.py apps/api/src/agrodigital/config.py apps/api/migrations/versions/0002_terrain_snapshots.py apps/api/tests/test_terrain_cache.py
git commit -m "feat(api): cache terrain snapshots" -m "Refs: AGD-059"
```

---

### Task 3: Clientes externos e endpoint de terreno

**Files:**
- Modify: `apps/api/src/agrodigital/services/terrain.py`
- Modify: `apps/api/src/agrodigital/schemas.py`
- Create: `apps/api/src/agrodigital/routers/terrain.py`
- Modify: `apps/api/src/agrodigital/main.py`
- Test: `apps/api/tests/test_terrain_endpoint.py`

**Interfaces:**
- Produces: `fetch_elevation(geometry, settings, client) -> dict[str, Any] | None`
- Produces: `fetch_osm_layers(geometry, settings, client) -> tuple[dict, dict, list[str]]`
- Produces: `load_or_refresh_terrain(property_, session, settings, client) -> dict[str, Any]`
- Produces: `TerrainSnapshotRead` Pydantic model
- Produces: `GET /api/v1/properties/{property_id}/terrain`

- [x] **Step 1: Write failing endpoint tests**

```python
def test_terrain_requires_authentication():
    with TestClient(app) as client:
        response = client.get(f"/api/v1/properties/{uuid4()}/terrain")
    assert response.status_code == 401

def test_terrain_returns_404_for_other_owner(fake_user):
    session = FakeSession(property_=None, snapshot=None)
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_user] = lambda: fake_user
    try:
        with TestClient(app) as client:
            response = client.get(f"/api/v1/properties/{uuid4()}/terrain")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 404

def test_terrain_returns_unavailable_when_providers_fail(fake_user):
    property_ = sample_property(fake_user.id)
    session = FakeSession(property_=property_, snapshot=None)
    app.dependency_overrides[get_db] = lambda: session
    app.dependency_overrides[get_current_user] = lambda: fake_user
    app.dependency_overrides[get_terrain_client] = lambda: FailingClient()
    try:
        with TestClient(app) as client:
            response = client.get(f"/api/v1/properties/{property_.id}/terrain")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 200
    assert response.json()["status"] == "unavailable"
```

- [x] **Step 2: Run tests and confirm failure**

Run: `PYTHONPATH=apps/api/src .venv/bin/python -m pytest apps/api/tests/test_terrain_endpoint.py -q`
Expected: FAIL because route and schema do not exist.

- [x] **Step 3: Implement external clients and route**

`fetch_elevation` samples up to eight exterior vertices plus centroid, calls the configured elevation URL with `latitude` and `longitude` comma lists, and maps the returned array to samples. `fetch_osm_layers` calls Overpass with `User-Agent: AgroDigitalTwin/1.0`, sets `Content-Type: application/x-www-form-urlencoded`, uses `data=` form, converts vegetation and water features, and returns both collections plus limitations. `load_or_refresh_terrain` returns a valid snapshot without network when `expires_at > now`; on refresh failure returns the previous payload with `stale=True`; with no previous snapshot returns `status="unavailable"`. Router calls `get_owned_property` and `load_or_refresh_terrain`, and registers under `settings.api_v1_prefix`.

- [x] **Step 4: Run tests and confirm pass**

Run: `PYTHONPATH=apps/api/src .venv/bin/python -m pytest apps/api/tests/test_terrain_endpoint.py apps/api/tests/test_terrain_service.py -q`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/api/src/agrodigital/services/terrain.py apps/api/src/agrodigital/schemas.py apps/api/src/agrodigital/routers/terrain.py apps/api/src/agrodigital/main.py apps/api/tests/test_terrain_endpoint.py
git commit -m "feat(api): expose terrain snapshot endpoint" -m "Refs: AGD-059"
```

---

### Task 4: Contrato de terreno no frontend

**Files:**
- Modify: `apps/web/src/types/api.ts`
- Modify: `apps/web/src/lib/schemas.ts`
- Create: `apps/web/src/hooks/useTerrain.ts`
- Test: `apps/web/src/hooks/useTerrain.test.tsx`

**Interfaces:**
- Produces: `TerrainSnapshot`, `TerrainSource`, `TerrainTopography` types
- Produces: `terrainSnapshotSchema`
- Produces: `useTerrain(propertyId: string | undefined)`
- Consumes: `apiGet` and TanStack Query

- [x] **Step 1: Write failing hook test**

```tsx
it("carrega terreno e devolve estado indisponível", async () => {
  vi.stubGlobal("fetch", vi.fn(async () =>
    new Response(JSON.stringify({
      property_id: "p1", status: "unavailable", stale: false,
      generated_at: "2026-12-04T12:00:00Z", sources: [],
      topography: null, vegetation: emptyCollection, water: emptyCollection,
      limitations: ["Overpass indisponível"]
    }), { status: 200, headers: { "content-type": "application/json" } })
  ));
  const { result } = renderHook(() => useTerrain("p1"), { wrapper });
  await waitFor(() => expect(result.current.data?.status).toBe("unavailable"));
  expect(result.current.data?.limitations).toContain("Overpass indisponível");
});
```

- [x] **Step 2: Run test and confirm failure**

Run: `npm --prefix apps/web run test -- useTerrain --run`
Expected: FAIL because hook/types do not exist.

- [x] **Step 3: Add types, Zod schema and hook**

Type `status` as `"ok" | "partial" | "unavailable"`, include `stale: boolean`, `sources`, `topography`, `vegetation`, `water` GeoJSON FeatureCollections and `limitations`. Schema uses `z.record(z.unknown())` for GeoJSON properties and coerces numeric fields. Hook uses `queryKey: ["terrain", propertyId]` and `enabled: Boolean(propertyId)`.

- [x] **Step 4: Run test and confirm pass**

Run: `npm --prefix apps/web run test -- useTerrain --run`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/types/api.ts apps/web/src/lib/schemas.ts apps/web/src/hooks/useTerrain.ts apps/web/src/hooks/useTerrain.test.tsx
git commit -m "feat(web): add terrain data contract" -m "Refs: AGD-059"
```

---

### Task 5: Galeria inicial e rota de nova propriedade

**Files:**
- Create: `apps/web/src/components/PropertyCard.tsx`
- Create: `apps/web/src/pages/PropertyGalleryPage.tsx`
- Create: `apps/web/src/pages/NewPropertyPage.tsx`
- Modify: `apps/web/src/pages/HomePage.tsx`
- Modify: `apps/web/src/app/App.tsx`
- Test: `apps/web/src/pages/PropertyGalleryPage.test.tsx`

**Interfaces:**
- Produces: `PropertyCard({ property }: { property: Property })`
- Produces: `PropertyGalleryPage()`
- Produces: `NewPropertyPage()`
- Consumes: `useProperties`, `useCreateProperty`, `PropertyForm`, `MapCanvas`

- [x] **Step 1: Write failing gallery tests**

```tsx
it("mostra propriedades em cards e o card de nova propriedade", async () => {
  renderGallery([propertyFixture()]);
  expect(await screen.findByRole("link", { name: /Fazenda Serra/i })).toBeTruthy();
  expect(screen.getByRole("link", { name: /Nova propriedade/i })).toBeTruthy();
});

it("não inicia com o mapa dominante", async () => {
  renderGallery([propertyFixture()]);
  expect(screen.queryByTestId("map-property-count")).toBeNull();
});

it("mostra estado vazio com convite para criar", async () => {
  renderGallery([]);
  expect(await screen.findByRole("link", { name: /Nova propriedade/i })).toBeTruthy();
  expect(screen.getByText(/Nenhuma propriedade cadastrada/i)).toBeTruthy();
});
```

- [x] **Step 2: Run tests and confirm failure**

Run: `npm --prefix apps/web run test -- PropertyGalleryPage --run`
Expected: FAIL because page does not exist.

- [x] **Step 3: Implement gallery, card and new-property route**

`HomePage` returns `PropertyGalleryPage`. Gallery keeps filters, summary and grid. `PropertyCard` links to `/propriedades/${property.id}` and shows name, location, area, perimeter, activities and validation. The final card links to `/propriedades/nova`. `NewPropertyPage` uses `MapCanvas` and `PropertyForm`, requires at least three points, creates the property and navigates to `/propriedades/${created.id}`. Add route `/propriedades/nova` before `:id` so it is not captured as an id.

- [x] **Step 4: Run tests and confirm pass**

Run: `npm --prefix apps/web run test -- PropertyGalleryPage --run`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/components/PropertyCard.tsx apps/web/src/pages/PropertyGalleryPage.tsx apps/web/src/pages/NewPropertyPage.tsx apps/web/src/pages/HomePage.tsx apps/web/src/app/App.tsx apps/web/src/pages/PropertyGalleryPage.test.tsx
git commit -m "feat(web): add property gallery and creation route" -m "Refs: AGD-059"
```

---

### Task 6: Workspace com abas Mapa e Desenho

**Files:**
- Create: `apps/web/src/pages/PropertyWorkspacePage.tsx`
- Modify: `apps/web/src/pages/PropertyPage.tsx`
- Modify: `apps/web/src/pages/PropertyDetailPage.tsx`
- Modify: `apps/web/src/app/App.tsx`
- Modify: `apps/web/src/app/AppShell.tsx`
- Modify: `apps/web/src/styles/app.css`
- Test: `apps/web/src/pages/PropertyWorkspacePage.test.tsx`

**Interfaces:**
- Produces: `PropertyWorkspacePage()` using `?view=mapa|desenho`
- Consumes: `useSearchParams`, `useProperty`, `useElements`, `MapCanvas`, `PropertyDrawingViewer`
- Produces: redirect from `/propriedades/:id/detalhe` to `/propriedades/:id?view=desenho`

- [x] **Step 1: Write failing tab tests**

```tsx
it("abre na visão de mapa por padrão e alterna para desenho", async () => {
  renderWorkspace("/propriedades/p1");
  expect(await screen.findByRole("tab", { name: "Mapa", selected: true })).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "Desenho" }));
  expect(await screen.findByLabelText("Visor de desenho técnico")).toBeTruthy();
});

it("respeita ?view=desenho na URL", async () => {
  renderWorkspace("/propriedades/p1?view=desenho");
  expect(await screen.findByRole("tab", { name: "Desenho", selected: true })).toBeTruthy();
});
```

- [x] **Step 2: Run tests and confirm failure**

Run: `npm --prefix apps/web run test -- PropertyWorkspacePage --run`
Expected: FAIL because workspace does not exist.

- [x] **Step 3: Implement workspace and routing**

`PropertyWorkspacePage` renders header, `role="tablist"` with `Mapa` and `Desenho`, and the selected view. `PropertyPage` can continue to be the map view content or be folded into the workspace; keep its existing edit behavior. `PropertyDetailPage` becomes a thin redirect to `?view=desenho`. AppShell links point to `?view=mapa` and `?view=desenho` for the active property. Add tab, chip and panel styles to `app.css` with existing tokens.

- [x] **Step 4: Run tests and confirm pass**

Run: `npm --prefix apps/web run test -- PropertyWorkspacePage --run`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/pages/PropertyWorkspacePage.tsx apps/web/src/pages/PropertyPage.tsx apps/web/src/pages/PropertyDetailPage.tsx apps/web/src/app/App.tsx apps/web/src/app/AppShell.tsx apps/web/src/styles/app.css apps/web/src/pages/PropertyWorkspacePage.test.tsx
git commit -m "feat(web): add property map and drawing workspace" -m "Refs: AGD-059"
```

---

### Task 7: Painel de terreno e camadas GeoJSON

**Files:**
- Create: `apps/web/src/components/TerrainPanel.tsx`
- Modify: `apps/web/src/components/MapCanvas.tsx`
- Modify: `apps/web/src/pages/PropertyWorkspacePage.tsx`
- Test: `apps/web/src/components/TerrainPanel.test.tsx`

**Interfaces:**
- Produces: `TerrainPanel({ propertyId }: { propertyId: string })`
- Produces: `MapCanvas` prop `overlays?: { id: string; label: string; data: GeoJSON.FeatureCollection; color: string }[]`
- Produces: chips `Vegetação` and `Água` that toggle overlay visibility

- [x] **Step 1: Write failing terrain panel tests**

```tsx
it("mostra indisponível sem inventar valores", async () => {
  renderPanel({ status: "unavailable", topography: null, vegetation: emptyCollection, water: emptyCollection, limitations: ["Overpass indisponível"] });
  expect(await screen.findByText(/indisponível/i)).toBeTruthy();
  expect(screen.queryByText(/elevação média/i)).toBeNull();
});

it("mostra topografia e contagens quando há dados", async () => {
  renderPanel({ status: "partial", topography: { min_elevation_m: 402, max_elevation_m: 443, mean_elevation_m: 422.5, relief_m: 41 }, vegetation: collectionWithTwoFeatures, water: emptyCollection, limitations: ["OSM pode não cobrir toda a área"] });
  expect(await screen.findByText("402 m")).toBeTruthy();
  expect(await screen.findByText("2 feições")).toBeTruthy();
});

it("exibe aviso de snapshot antigo", async () => {
  renderPanel({ status: "partial", stale: true, topography: null, vegetation: emptyCollection, water: emptyCollection, limitations: [] });
  expect(await screen.findByText(/dados podem estar desatualizados/i)).toBeTruthy();
});
```

- [x] **Step 2: Run tests and confirm failure**

Run: `npm --prefix apps/web run test -- TerrainPanel --run`
Expected: FAIL because component does not exist.

- [x] **Step 3: Implement panel and overlays**

`TerrainPanel` calls `useTerrain(propertyId)` and renders loading, error, unavailable, partial and ok states with source attribution and limitations. It renders topography as min/max/mean/relief and vegetation/water as feature counts. `MapCanvas` accepts overlays and creates sources/layers `terrain-<id>-fill`, `terrain-<id>-line`, `terrain-<id>-circle`, with visibility toggled by chips. Wire `TerrainPanel` and overlays into the workspace below the active view so both tabs share the same data.

- [x] **Step 4: Run tests and confirm pass**

Run: `npm --prefix apps/web run test -- TerrainPanel --run`
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/components/TerrainPanel.tsx apps/web/src/components/TerrainPanel.test.tsx apps/web/src/components/MapCanvas.tsx apps/web/src/pages/PropertyWorkspacePage.tsx
git commit -m "feat(web): show terrain insights and overlays" -m "Refs: AGD-059"
```

---

### Task 8: Documentação e verificação final

**Files:**
- Modify: `docs/README.md`
- Modify: `apps/web/README.md`
- Modify: `docs/superpowers/plans/2026-12-04-agd-059-propriedade-orientada-a-dados.md`
- Test: whole project

**Interfaces:**
- Consumes: todas as tasks anteriores

- [x] **Step 1: Update docs and mark tasks**

Add the spec and plan to `docs/README.md`, document the gallery/workspace flow and the public terrain sources in `apps/web/README.md`, and mark completed checkboxes in this plan.

- [x] **Step 2: Run backend verification**

Run: `make PYTHON=.venv/bin/python lint typecheck`
Expected: `All checks passed!` and `Success: no issues found`.
Run: `DATABASE_URL="postgresql+psycopg://agrodigital:change-me@localhost:15432/agrodigital" PYTHONPATH=apps/api/src .venv/bin/python -m pytest apps/api/tests -q`
Expected: all tests pass.

- [x] **Step 3: Run frontend verification**

Run: `npm --prefix apps/web run lint`
Run: `npm --prefix apps/web run typecheck`
Run: `npm --prefix apps/web run test -- --run`
Run: `npm --prefix apps/web run build`
Expected: all pass.

- [x] **Step 4: Run compose validation**

Run: `set -a && . ./.env && set +a && docker compose -f infra/docker-compose.yml config -q`
Expected: exit 0.

- [x] **Step 5: Commit and integrate**

```bash
git add docs/README.md apps/web/README.md docs/superpowers/plans/2026-12-04-agd-059-propriedade-orientada-a-dados.md
git commit -m "docs(agd-059): document property data experience" -m "Refs: AGD-059"
git switch developer
git merge --no-ff feature/AGD-059-propriedade-orientada-a-dados -m "feat(web): merge AGD-059 property data experience" -m "Refs: AGD-059"
git branch -d feature/AGD-059-propriedade-orientada-a-dados
```

Move `https://github.com/kfrural/AgroDigital-Twin/issues/66` para `Concluído` no Project 13.
