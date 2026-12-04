# AGD-060 - Enquadramento e camadas geográficas: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** O mapa abre enquadrado na propriedade selecionada e o visor de desenho exibe vegetação, água e amostras de topografia com controles, legenda e vértices opcionais.

**Architecture:** O `MapCanvas` calcula bounds a partir das geometrias das propriedades e chama `fitBounds` sem interferir no foco por geocodificação. O `PropertyDrawingViewer` projeta as coleções de terreno e as amostras de elevação com a mesma transformação do perímetro, adiciona controles locais e mantém os vértices ocultos por padrão.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, MapLibre, SVG.

**Spec:** `docs/superpowers/specs/2026-12-04-enquadramento-e-camadas-geograficas-design.md`

## Global Constraints

- Não interpolar curvas de nível nem criar valores de elevação.
- Não adicionar dependências.
- Sem comentários no código; identificadores em inglês; textos em pt-BR.
- Geometrias continuam em SRID 4326.
- Nenhum dado de terreno é inventado quando a API retorna vazio ou indisponível.
- Vértices do perímetro ficam ocultos por padrão.
- Não commitar sem solicitação explícita do usuário.

## Review Focus

- Propriedade com geometria fora do centro inicial deve aparecer enquadrada.
- Busca por local continua priorizando `focusLocation`.
- `fitBounds` não deve rodar a cada interação de desenho.
- Vegetação/água devem aceitar Point, LineString, Polygon e MultiPolygon.
- Topografia indisponível não pode gerar pontos ou faixa de elevação.
- Vértices ocultos não podem quebrar seleção, zoom ou enquadramento.

---

### Task 1: Enquadramento automático do mapa

**Files:**
- Modify: `apps/web/src/components/MapCanvas.tsx`
- Test: `apps/web/src/components/MapCanvas.test.tsx`

**Interfaces:**
- Produces: `boundsFromGeometries(geometries: GeoJsonGeometry[]): [[number, number], [number, number]] | null`
- Consumes: `properties`, `focusLocation`, `mapReady`

- [ ] **Step 1: Write failing tests**

```tsx
it("enquadra o mapa nas propriedades carregadas", () => {
  render(<MapCanvas properties={[propertyFixture()]} />);
  expect(maplibreMock.fitBounds).toHaveBeenCalledWith(
    [[-43.9, -19.9], [-43.8, -19.8]],
    expect.objectContaining({ padding: 48 })
  );
});
```

Também cobrir `focusLocation` sem chamada de `fitBounds`.

- [ ] **Step 2: Run and confirm failure**

Run: `npm --prefix apps/web run test -- MapCanvas.test.tsx`

- [ ] **Step 3: Implement bounds and fit effect**

Adicionar `fitBounds` ao mock, calcular bounds recursivamente das geometrias e executar o enquadramento apenas após o mapa carregar, sem foco ativo e quando a chave das propriedades mudar.

- [ ] **Step 4: Run tests**

Run: `npm --prefix apps/web run test -- MapCanvas.test.tsx`

---

### Task 2: Camadas de terreno no desenho

**Files:**
- Modify: `apps/web/src/components/PropertyDrawingViewer.tsx`
- Modify: `apps/web/src/pages/PropertyDrawingView.tsx`
- Test: `apps/web/src/components/PropertyDrawingViewer.test.tsx`

**Interfaces:**
- Produces: prop opcional `terrain?: TerrainSnapshot | null`
- Consumes: `terrain.vegetation`, `terrain.water`, `terrain.topography.samples`

- [ ] **Step 1: Write failing tests**

Cobrir vegetação/água desenhadas, rótulo de elevação, alternância de camadas e vértices ocultos por padrão.

- [ ] **Step 2: Run and confirm failure**

Run: `npm --prefix apps/web run test -- PropertyDrawingViewer.test.tsx`

- [ ] **Step 3: Implement projected terrain layers**

Reutilizar `geometryPoints` e `geometryRings` para projetar as feições. Renderizar vegetação em verde e água em azul antes do perímetro, com `<title>` descritivo. Renderizar amostras de topografia com cor por elevação, rótulo em metros e legenda de mínimo/média/máximo/relevo.

- [ ] **Step 4: Add drawing controls**

Adicionar chips de vegetação, água e topografia e botão `Mostrar vértices`/`Ocultar vértices`. Vértices permanecem ocultos por padrão. Vértices visíveis recebem `<title>` com coordenadas.

- [ ] **Step 5: Wire terrain query**

`PropertyDrawingView` consulta `useTerrain(id)` e passa o snapshot ao viewer. Estados vazios ou indisponíveis não geram camadas.

- [ ] **Step 6: Run tests**

Run: `npm --prefix apps/web run test -- PropertyDrawingViewer.test.tsx PropertyDrawingView.test.tsx`

---

### Task 3: Legenda, estilos e documentação

**Files:**
- Modify: `apps/web/src/styles/app.css`
- Modify: `apps/web/README.md`
- Test: `apps/web/src/components/PropertyDrawingViewer.test.tsx`

- [ ] **Step 1: Add styles**

Estilizar legenda, faixa de elevação e estado do terreno sem alterar o layout responsivo existente.

- [ ] **Step 2: Update documentation**

Registrar enquadramento automático, camadas do desenho, topografia amostrada e vértices opcionais.

- [ ] **Step 3: Verify**

Run: `npm --prefix apps/web run lint`
Run: `npm --prefix apps/web run typecheck`
Run: `npm --prefix apps/web run test`
Run: `npm --prefix apps/web run build`
