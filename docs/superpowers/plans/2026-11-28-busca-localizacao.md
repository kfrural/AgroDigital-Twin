# Busca de localização no mapa Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Permitir pesquisar uma localização e centralizar o mapa no resultado sem alterar o perímetro desenhado.

**Architecture:** Um utilitário isolado consulta o Nominatim e normaliza resultados; um componente de busca controla entrada, estados e seleção; `MapCanvas` recebe a localização escolhida e centraliza o mapa com um marcador temporário. `HomePage` apenas liga os dois, mantendo `draftPoints` separado.

**Tech Stack:** React 18, TypeScript, Vitest, Testing Library, MapLibre GL, Nominatim/OpenStreetMap.

**Spec:** `docs/superpowers/specs/2026-11-28-busca-localizacao-design.md`

## Global Constraints

- Sem comentários no código.
- Identificadores de código em inglês; textos de interface em português do Brasil.
- Sem novas dependências de runtime.
- Sem credenciais ou chaves de API no repositório.
- Testes não podem depender de rede: `fetch` e MapLibre devem ser mockados.
- Resultados são locais aproximados e não viram vértices do perímetro.

## Review Focus

- Consulta com menos de 3 caracteres: não dispara requisição e não mostra erro.
- Resposta HTTP não OK: mostra erro legível e não quebra a página.
- Resultado sem `lat`/`lon` válidos: é descartado em vez de quebrar o mapa.
- Seleção do resultado: centraliza o mapa, mostra marcador e não altera `draftPoints`.
- Ausência de resultados: mostra estado vazio com orientação clara.

---

### Task 1: Normalizar resultados do Nominatim

**Files:**
- Create: `apps/web/src/lib/geocode.ts`
- Test: `apps/web/src/lib/geocode.test.ts`

**Interfaces:**
- Consumes: `fetch` global.
- Produces: `GeocodeResult` (`id`, `label`, `latitude`, `longitude`, `source`) e `searchLocations(query: string, signal?: AbortSignal): Promise<GeocodeResult[]>`.

- [x] **Step 1: Write the failing test**

```ts
it("normaliza resultados do Nominatim e limita a busca ao Brasil", async () => {
  const fetchMock = vi.fn(async () => ({
    ok: true,
    json: async () => [{ place_id: 42, display_name: "Belo Horizonte, MG", lat: "-19.9", lon: "-43.9" }]
  }));
  vi.stubGlobal("fetch", fetchMock);

  const results = await searchLocations("Belo Horizonte");

  expect(results).toEqual([{
    id: "42",
    label: "Belo Horizonte, MG",
    latitude: -19.9,
    longitude: -43.9,
    source: "OpenStreetMap Nominatim"
  }]);
  const url = String(fetchMock.mock.calls[0][0]);
  expect(url).toContain("countrycodes=br");
  expect(url).toContain("accept-language=pt-BR");
  expect(url).toContain("limit=5");
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `npm --prefix apps/web test -- --run src/lib/geocode.test.ts`  
Expected: FAIL com módulo não encontrado.

- [x] **Step 3: Implement `searchLocations`**

Implementar URL em `VITE_GEOCODER_URL` (padrão Nominatim quando vazia) com `format=jsonv2`, `addressdetails=1`, `limit=5`, `countrycodes=br`, `accept-language=pt-BR`, `q` codificado; retornar `[]` para query com menos de 3 caracteres; lançar erro para `response.ok === false` ou payload não array; descartar itens malformados e coordenadas fora de `-90..90` e `-180..180`.

- [x] **Step 4: Run test to verify it passes**

Run: `npm --prefix apps/web test -- --run src/lib/geocode.test.ts`  
Expected: PASS.

- [x] **Step 5: Commit**

```bash
git add apps/web/src/lib/geocode.ts apps/web/src/lib/geocode.test.ts
git commit -m "feat(web): normalizar busca do nominatim" -m "Refs: AGD-049"
```

### Task 2: Componente de busca

**Files:**
- Create: `apps/web/src/components/LocationSearch.tsx`
- Create: `apps/web/src/components/LocationSearch.test.tsx`
- Modify: `apps/web/src/styles.css`

**Interfaces:**
- Consumes: `searchLocations`, `GeocodeResult`.
- Produces: `LocationSearch` com props `{ onSelect: (location: GeocodeResult) => void }`.

- [x] **Step 1: Write the failing test**

```tsx
it("mostra resultados e permite selecionar um local", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => ({
    ok: true,
    json: async () => [{ place_id: 7, display_name: "Poços de Caldas, MG", lat: "-21.47", lon: "-46.56" }]
  })));
  const onSelect = vi.fn();

  render(<LocationSearch onSelect={onSelect} />);
  fireEvent.change(screen.getByLabelText("Buscar localização"), { target: { value: "Poços de Caldas" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar" }));

  const result = await screen.findByRole("button", { name: /Poços de Caldas, MG/ });
  expect(screen.getByText(/OpenStreetMap Nominatim/)).toBeTruthy();
  fireEvent.click(result);
  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({
    label: "Poços de Caldas, MG",
    latitude: -21.47,
    longitude: -46.56
  }));
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `npm --prefix apps/web test -- --run src/components/LocationSearch.test.tsx`  
Expected: FAIL com componente não encontrado.

- [x] **Step 3: Implement `LocationSearch`**

Implementar formulário com `role="search"`, `label` visível e consulta somente no submit; sem autocomplete por digitação. Usar `AbortController`, termo da requisição em ref, limpeza ao alterar o campo e intervalo mínimo de um segundo entre consultas com botão desabilitado e marcação compartilhada entre instâncias do componente.
 Lista de resultados como botões, estados `idle`, `loading`, `empty` e `error`, container `aria-live="polite"`. Texto de erro: "Não foi possível buscar a localização. Tente novamente." Texto vazio: "Nenhuma localização encontrada. Tente outro termo." Cada resultado e a seleção devem exibir `source`.

- [x] **Step 4: Add styles**

Adicionar estilos para `.location-search`, `.search-form`, `.search-results`, `.search-result`, `.search-meta` e `.search-status` sem sobrescrever `.button` ou `.field`.

- [x] **Step 5: Run test to verify it passes**

Run: `npm --prefix apps/web test -- --run src/components/LocationSearch.test.tsx`  
Expected: PASS.

- [x] **Step 6: Commit**

```bash
git add apps/web/src/components/LocationSearch.tsx apps/web/src/components/LocationSearch.test.tsx apps/web/src/styles.css
git commit -m "feat(web): adicionar barra de busca de localizacao" -m "Refs: AGD-049"
```

### Task 3: Integrar resultado ao mapa

**Files:**
- Modify: `apps/web/src/components/MapCanvas.tsx`
- Modify: `apps/web/src/pages/HomePage.tsx`
- Test: `apps/web/src/components/MapCanvas.test.tsx`
- Modify: `apps/web/src/App.test.tsx`

**Interfaces:**
- Consumes: `GeocodeResult` de Task 1; `LocationSearch` de Task 2.
- Produces: `MapCanvas` aceita `focusLocation?: GeocodeResult | null`; `HomePage` guarda `focusLocation` em estado local.

- [x] **Step 1: Write the failing test**

```tsx
it("centraliza o mapa no resultado selecionado", () => {
  const flyTo = vi.fn();
  const setLngLat = vi.fn(() => ({ addTo: vi.fn() }));
  vi.mock("maplibre-gl", () => ({
    default: {
      Map: class { on() {} addControl() {} addSource() {} addLayer() {} getSource() { return { setData: vi.fn() }; } remove() {} off() {} flyTo },
      NavigationControl: class {},
      Marker: class { setLngLat = setLngLat; remove() {} }
    }
  }));

  render(<MapCanvas properties={[]} focusLocation={{ id: "1", label: "Belo Horizonte", latitude: -19.9, longitude: -43.9, source: "OpenStreetMap Nominatim" }} />);

  expect(flyTo).toHaveBeenCalledWith(expect.objectContaining({ center: [-43.9, -19.9], zoom: 14 }));
  expect(setLngLat).toHaveBeenCalledWith([-43.9, -19.9]);
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `npm --prefix apps/web test -- --run src/components/MapCanvas.test.tsx`  
Expected: FAIL porque `focusLocation` não existe.

- [x] **Step 3: Implement `focusLocation`**

Adicionar prop `focusLocation?: GeocodeResult | null`; criar `markerRef`; em efeito, chamar `map.flyTo({ center: [longitude, latitude], zoom: 14 })`, remover marcador anterior, criar `new maplibregl.Marker().setLngLat([...]).addTo(map)` e limpar marcador no cleanup. Manter a criação do mapa fora das dependências de `properties` e usar `propertiesRef.current` no `load`. Não alterar `draftPoints`.

- [x] **Step 4: Update `App.test.tsx` mock**

Adicionar `flyTo`, `Marker`, `setLngLat` e `remove` ao mock existente de `maplibre-gl`.

- [x] **Step 5: Wire `HomePage`**

Adicionar `const [focusLocation, setFocusLocation] = useState<GeocodeResult | null>(null)`; renderizar `<LocationSearch onSelect={setFocusLocation} />` antes de `<MapCanvas ... focusLocation={focusLocation} />`.

- [x] **Step 6: Run tests to verify they pass**

Run: `npm --prefix apps/web test -- --run src/components/MapCanvas.test.tsx src/App.test.tsx`  
Expected: PASS.

- [x] **Step 7: Commit**

```bash
git add apps/web/src/components/MapCanvas.tsx apps/web/src/components/MapCanvas.test.tsx apps/web/src/App.test.tsx apps/web/src/pages/HomePage.tsx
git commit -m "feat(web): centralizar mapa no resultado da busca" -m "Refs: AGD-049"
```

### Task 4: Documentação e verificação final

**Files:**
- Modify: `docs/README.md`
- Modify: `docs/operations/execucao-e-testes.md`
- Modify: `apps/web/README.md`
- Modify: `docs/project/kanban.md`

**Interfaces:**
- Consumes: comportamento das Tasks 1 a 3.

- [x] **Step 1: Documentar**

Adicionar link para o design doc em `docs/README.md`; registrar que a busca usa Nominatim externo apenas para navegação, não define limites e dispara somente no submit; documentar `VITE_GEOCODER_URL` em `.env.example` e `docs/operations/configuracao.md`; acrescentar `npm run dev` → busca no mapa em `apps/web/README.md`; adicionar checagem ao guia de execução.

- [x] **Step 2: Verificar**

Run: `npm --prefix apps/web run lint && npm --prefix apps/web run typecheck && npm --prefix apps/web test -- --run && npm --prefix apps/web run build`  
Expected: PASS.

- [x] **Step 3: Commit**

```bash
git add docs/README.md docs/operations/execucao-e-testes.md apps/web/README.md docs/project/kanban.md
git commit -m "docs(web): documentar busca de localizacao" -m "Refs: AGD-049"
```
