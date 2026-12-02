# Alternar mapa entre ruas e imagem de satélite — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Adicionar ao mapa um controle `Ruas`/`Satélite` que alterna a base cartográfica sem recriar o mapa nem perder overlays.

**Architecture:** `mapConfig.ts` passa a concentrar os identificadores e a URL da base de satélite. `MapCanvas` adiciona uma source raster de satélite no evento `load`, guarda os IDs das camadas base existentes e alterna `visibility` com `setLayoutProperty`. As overlays de propriedades, rascunho e marcador permanecem em sources separadas.

**Tech Stack:** React 18, TypeScript, MapLibre GL, Vitest, Testing Library, Vite.

**Spec:** `docs/superpowers/specs/2026-11-28-mapa-satelite-design.md`

## Global Constraints

- Sem dependências novas de runtime.
- Sem credenciais no repositório; `VITE_SATELLITE_TILE_URL` é opcional.
- Identificadores de código em inglês; documentação em português do Brasil.
- Sem comentários no código.
- Geometrias e projeções não são alteradas.
- A imagem de satélite é indicador de observação, nunca diagnóstico.
- Testes não dependem de rede.

## Review Focus

- Estilo configurado por `VITE_MAP_STYLE_URL`: a alternância deve usar os IDs reais das camadas retornados por `getStyle()`, não IDs fixos — teste em `Task 2`.
- Instância do mapa: alternar não pode chamar `map.remove()` — teste em `Task 2`.
- Overlays: alternar não pode chamar `setData()` nas sources de propriedades/rascunho nem remover o marcador — teste em `Task 2`.
- URL ausente: `getSatelliteTileUrl()` deve usar a URL padrão da Esri — teste em `Task 1`.
- Voltar para `Ruas`: deve restaurar as camadas base e ocultar o satélite — teste em `Task 2`.

---

### Task 1: Configuração da camada de satélite

**Files:**
- Modify: `apps/web/src/lib/mapConfig.ts`
- Modify: `apps/web/src/env.d.ts`
- Create: `apps/web/src/lib/mapConfig.test.ts`

**Interfaces:**
- Consumes: `StyleSpecification` de `maplibre-gl`.
- Produces: `SATELLITE_SOURCE_ID = "basemap-satellite"`, `SATELLITE_LAYER_ID = "basemap-satellite"`, `DEFAULT_SATELLITE_TILE_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"`, `SATELLITE_ATTRIBUTION = "Tiles © Esri — Esri, Maxar, Earthstar Geographics"`, `BaseLayerMode = "streets" | "satellite"`, `getSatelliteTileUrl(): string`.

- [x] **Step 1: Write the failing tests**

```ts
it("usa a URL padrão da Esri quando VITE_SATELLITE_TILE_URL não está definida", () => {
  vi.resetModules();
  vi.stubEnv("VITE_SATELLITE_TILE_URL", "");
  return import("./mapConfig").then(({ getSatelliteTileUrl }) => {
    expect(getSatelliteTileUrl()).toBe(DEFAULT_SATELLITE_TILE_URL);
  });
});
```

```ts
it("usa VITE_SATELLITE_TILE_URL quando definida", () => {
  vi.resetModules();
  vi.stubEnv("VITE_SATELLITE_TILE_URL", "https://tiles.local/{z}/{x}/{y}");
  return import("./mapConfig").then(({ getSatelliteTileUrl }) => {
    expect(getSatelliteTileUrl()).toBe("https://tiles.local/{z}/{x}/{y}");
  });
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npm --prefix apps/web test -- --run src/lib/mapConfig.test.ts`
Expected: FAIL because exports do not exist.

- [x] **Step 3: Implement the constants and `getSatelliteTileUrl()`**

Add `VITE_SATELLITE_TILE_URL` to `apps/web/src/env.d.ts`. In `mapConfig.ts`, export the exact constants and `BaseLayerMode` from the Interfaces block. `getSatelliteTileUrl()` returns `import.meta.env.VITE_SATELLITE_TILE_URL?.trim() || DEFAULT_SATELLITE_TILE_URL`.

- [x] **Step 4: Run tests to verify they pass**

Run: `npm --prefix apps/web test -- --run src/lib/mapConfig.test.ts`
Expected: PASS with 2 tests.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/lib/mapConfig.ts apps/web/src/lib/mapConfig.test.ts apps/web/src/env.d.ts
git commit -m "feat(web): configurar camada de satelite" -m "Refs: AGD-050"
```

### Task 2: Alternância de visibilidade no MapCanvas

**Files:**
- Modify: `apps/web/src/components/MapCanvas.tsx`
- Modify: `apps/web/src/components/MapCanvas.test.tsx`

**Interfaces:**
- Consumes: constants and `BaseLayerMode` from `apps/web/src/lib/mapConfig.ts`.
- Produces: `baseLayer` state local to `MapCanvas`; buttons with accessible names `Ruas` and `Satélite`.

- [x] **Step 1: Extend the MapLibre mock**

Add `getStyle: () => ({ layers: [{ id: "osm" }] })`, `getLayer: () => true`, `setLayoutProperty: vi.fn()`, and a shared `setData: vi.fn()` returned by `getSource()` to `maplibreMock` in `apps/web/src/components/MapCanvas.test.tsx`.

- [x] **Step 2: Write the failing tests**

```ts
it("adiciona a camada de satélite abaixo da base e oculta por padrão", () => {
  render(<MapCanvas properties={[]} />);

  expect(maplibreMock.addSource).toHaveBeenCalledWith("basemap-satellite", {
    type: "raster",
    tiles: [DEFAULT_SATELLITE_TILE_URL],
    tileSize: 256,
    attribution: SATELLITE_ATTRIBUTION
  });
  expect(maplibreMock.addLayer).toHaveBeenCalledWith(
    expect.objectContaining({
      id: "basemap-satellite",
      source: "basemap-satellite",
      layout: { visibility: "none" }
    }),
    "osm"
  );
});
```

```ts
it("alterna ruas e satélite sem recriar o mapa ou alterar overlays", () => {
  const focusLocation = {
    id: "1",
    label: "Belo Horizonte",
    latitude: -19.9,
    longitude: -43.9,
    source: "OpenStreetMap Nominatim"
  };
  render(<MapCanvas properties={[]} focusLocation={focusLocation} />);

  fireEvent.click(screen.getByRole("button", { name: "Satélite" }));

  expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith("basemap-satellite", "visibility", "visible");
  expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith("osm", "visibility", "none");
  expect(maplibreMock.mapRemove).not.toHaveBeenCalled();
  expect(maplibreMock.markerRemove).not.toHaveBeenCalled();
  expect(maplibreMock.setData).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Ruas" }));

  expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith("basemap-satellite", "visibility", "none");
  expect(maplibreMock.setLayoutProperty).toHaveBeenCalledWith("osm", "visibility", "visible");
});
```

- [x] **Step 3: Run tests to verify they fail**

Run: `npm --prefix apps/web test -- --run src/components/MapCanvas.test.tsx`
Expected: FAIL because the control and satellite layer do not exist.

- [x] **Step 4: Implement the toggle**

In `MapCanvas`, import the constants from `mapConfig.ts`. Add `baseLayer` state with initial value `"streets"` and refs for the current mode, base layer IDs, and loaded state. In the existing `load` callback, capture `map.getStyle().layers.map((layer) => layer.id)` before adding overlays, add the satellite source with `getSatelliteTileUrl()`, add the satellite layer with `layout: { visibility: "none" }` and `beforeId` equal to the first captured ID, then apply the current mode. Add an effect that calls `setLayoutProperty` for the satellite layer and each captured base layer whenever `baseLayer` changes after load. Render a `role="group"` control with `aria-label="Base do mapa"`, buttons `Ruas` and `Satélite`, and `aria-pressed` reflecting the active mode.

- [x] **Step 5: Run tests to verify they pass**

Run: `npm --prefix apps/web test -- --run src/components/MapCanvas.test.tsx`
Expected: PASS with 4 tests.

- [x] **Step 6: Commit**

```bash
git add apps/web/src/components/MapCanvas.tsx apps/web/src/components/MapCanvas.test.tsx
git commit -m "feat(web): alternar base do mapa" -m "Refs: AGD-050"
```

### Task 3: Estilo do controle e documentação

**Files:**
- Modify: `apps/web/src/styles.css`
- Modify: `.env.example`
- Modify: `apps/web/README.md`
- Modify: `docs/operations/configuracao.md`
- Modify: `docs/operations/execucao-e-testes.md`
- Modify: `docs/README.md`

**Interfaces:**
- Consumes: `role="group"` with `aria-label="Base do mapa"` from Task 2.
- Produces: documented `VITE_SATELLITE_TILE_URL` and links to the spec/plan.

- [x] **Step 1: Add styles**

In `apps/web/src/styles.css`, style `.basemap-control` as a compact segmented control positioned inside the map header area, with clear active state via `[aria-pressed="true"]` and visible focus outlines. Do not overlay the drawing canvas.

- [x] **Step 2: Document configuration**

Add `VITE_SATELLITE_TILE_URL` to `.env.example` and to the frontend table and `.env.example` block in `docs/operations/configuracao.md`. State in `apps/web/README.md` and `docs/operations/execucao-e-testes.md` that the satellite layer uses Esri by default, is observational only, and does not replace field validation.

- [x] **Step 3: Link the design and plan**

Add the satellite design doc and plan to `docs/README.md` in the same section as the other design docs.

- [x] **Step 4: Run verification**

Run: `npm --prefix apps/web run lint && npm --prefix apps/web run typecheck && npm --prefix apps/web test -- --run && npm --prefix apps/web run build`
Expected: lint and typecheck clean; 26 tests passing; build succeeds.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/styles.css .env.example apps/web/README.md docs/operations/configuracao.md docs/operations/execucao-e-testes.md docs/README.md
git commit -m "docs(web): documentar camada de satelite" -m "Refs: AGD-050"
```
