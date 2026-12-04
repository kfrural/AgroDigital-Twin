# AGD-061 - Divisao de pastos, piquetes e pontos de agua: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Estender a experiencia da propriedade para incluir cercas de pastos, divisao em piquetes e registro de pontos de agua (lagos, poços, nascentes), com funcionamento semelhante ao das lavouras (mudanca apenas do tipo).

**Architecture:** O `PropertyDrawingViewer` recebera um prop opcional `areaType?'` que define o tipo de area sendo desenhada. Conforme o tipo, mudam as cores, icones e legendas, mas a logica de desenho (zoom, pan, vértices) permanece inalterada. O mapa (`MapCanvas`) nao sera alterado.

**Tech Stack:** React, TypeScript, Vitest, Testing Library, MapLibre, SVG.

**Spec:** `docs/superpowers/specs/2026-12-04-divisao-pastos-piquetes-pontos-agua-design.md`

**Global Constraints**

- Mudanca apenas do "tipo" da area; geometrias continuam em SRID 4326.
- Sem comentários no codigo; identificadores em ingles; textos em pt-BR.
- Sem novas dependencias.
- Nao afirmar diagnostico, produtividade ou condicao real nao observada.
- Nao commitar sem solicitacao explicit.

**Review Focus**

- Tipos de area: pasture-fence, paddock, water-point.
- Cores e icones consistentes com o padrao de lavouras.
- Interface intuitiva, botões na toolbar para alternar modos.
- Testes de componentes existentes nao devem quebrar.

---

### Task 1: Adicionar prop areaType ao PropertyDrawingViewer

**Files:**
- Modify: `apps/web/src/components/PropertyDrawingViewer.tsx`
- Test: `apps/web/src/components/PropertyDrawingViewer.test.tsx`

**Interfaces:**
- Produce: prop `areaType?: 'pasture-fence' | 'paddock' | 'water-point'`
- Consome: definicao de cores e icones por tipo

- [ ] **Step 1: Write failing test**

```tsx
it("renderiza area do tipo pasture-fence com cor verde", () => {
  const { container } = render(
    <PropertyDrawingViewer
      property={propertyFixture()}
      elements={[]}
      areaType="pasture-fence"
    />
    // verificar cor verde no poligono ou legenda
  });
```

Tambem testar `paddock` e `water-point`.

- [ ] **Step 2: Run and confirm failure**

Run: `npm --prefix apps/web run test -- PropertyDrawingViewer.test.tsx`

- [ ] **Step 3: Implement areaType no componente**

Adicionar destructuring do prop, definir mapa de cores por tipo, aplicar estilo condicional nos elementos desenhados (vegetacao, agua, perimetro).

- [ ] **Step 3: Run tests**

Run: `npm --prefix apps/web run test -- PropertyDrawingViewer.test.tsx`

- [ ] **Step 4: Verify visual output**

Manually check no navegador que as cores estao corretas.

---

### Task 2: Adicionar botoes de modo na toolbar do PropertyDrawingViewer

**Files:**
- Modify: `apps/web/src/components/PropertyDrawingViewer.tsx`
- Test: `apps/web/src/components/PropertyDrawingViewer.test.tsx`

**Interfaces:**
- Produz: botoos na toolbar com aria-labels e estados `active`.

- [ ] **Step 1: Write failing test**

Cobrir a aparecencia dos botoos "Desenhar cerca", "Dividir piquete", "Marcar ponto de agua" e a ativacao do modo correspondente.

- [ ] **Step 2: Run and confirm failure**

Run test and confirm missing buttons.

- [ ] **Step 3: Implementar botoos na toolbar**

Adicionar tres botoes na secao de controles, com onClick que seta `areaType` no estado global ou prop passada para baixo.

- [ ] **Step 3: Run tests**

Run: `npm --prefix apps/web run test -- PropertyDrawingViewer.test.tsx`

---

### Task 3: Legenda e estilos das areas

**Files:**
- Modify: `apps/web/src/styles/app.css`
- Modify: `apps/web/src/components/PropertyDrawingViewer.tsx`

- [ ] **Step 1: Add CSS styles**

Definir cores para cada tipo (pasture-fence verde, paddock laranja, water-point azul claro) e estilos de legenda.

- [ ] **Step 2: Update documentation**

Registrar os novos tipos e como eles aparecem no visor.

- [ ] **Step 3: Verify**

Run: `npm --prefix apps/web run lint`
Run: `npm --prefix apps/web run typecheck`
Run: `npm --prefix apps/web run test`

---

### Task 4: Verificacao final e fecho

**Files:**
- Verificar todos os testes.
- Mover card AGD-061 de `Em Andamento` para `Concluido` no project board.
- Confirmar que nenhum teste existente quebrou.

- [ ] **Step 1: Run full test suite**

`npm --prefix apps/web run test`

- [ ] **Step 2: Run typecheck e build**

`npm --prefix apps/web run typecheck && npm --prefix apps/web run build`

- [ ] **Step 3: Mover card no project**

`gh project item-edit 13 --owner @me --url https://github.com/kfrural/AgroDigital-Twin/issues/68 --field Status --value "Concluido"`

- [ ] **Step 4: Apagar branch (se nao houver commit pendente)**

`git branch -d feature/AGD-061-divisao-pastos-piquetes-pontos-agua` (apenas se nao houver commits, ou fazer merge se solicitado).

---

### Dicas importantes

- O `areaType` e' opcional; se nao informado, o componente mantem comportamento padrao (perimetro/elementos).
- As cores podem ser definidas como constantes no topo do arquivo ou em um arquivo de theme compartilhado.
- Os icones podem reutilizar a logica ja existente para elementos, apenas mudando o `fill` ou `stroke`.
- Caso houver necessidade de salvar esses desenhos no backend, sera necessario um novo endpoint, mas isso fica para uma futura entrega.
