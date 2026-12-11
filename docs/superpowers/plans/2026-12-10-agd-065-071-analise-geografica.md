# AGD-065-071 Analise geografica e experiencia profissional

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Tornar a analise geografica o centro do produto, com evidencia rastreavel, comparacao entre areas e demonstracao convincente.

**Architecture:** Reaproveitar APIs e hooks existentes (`properties`, `elements`, `terrain`, `signals`). Novas visoes no frontend; sem diagnostico/produtividade/regularizacao. Dados simulados apenas quando marcados como simulados.

**Tech Stack:** React, TypeScript, Vite, Vitest, FastAPI existente.

---

## Escopo executado nesta entrega

### Task 1: Base de planejamento
- [x] Adicionar AGD-065..AGD-071 em `docs/project/issues.csv`.
- [x] Registrar plano.
- [ ] Mover cards no board (requer sync/gh project item id por issue).

### Task 2: AGD-065 compatibilidade de build
- [x] Tornar `PropertyDrawingViewer` compatível com prop `areaType` (branch AGD-061) sem quebrar `terrain`.
- [ ] Revisar merge real da branch remota AGD-061 antes de integrar.

### Task 3: AGD-066 painel de analise geografica
- [ ] Criar aba/visão "Análise" no workspace da propriedade.
- [ ] Mostrar resumo: área/perímetro, contagem por categoria, cobertura de vegetação/água (features), altitude min/média/max quando disponível.
- [ ] Mostrar fonte/data/método/estado para terreno e observações.
- [ ] Estados vazios claros.

### Task 4: AGD-068 selecao e legenda
- [ ] Lista de áreas com clique destacando item.
- [ ] Legenda de cores por categoria/camada.

### Task 5: AGD-069 demo rotulado
- [ ] Botão "Carregar exemplo" na lista de propriedades (somente com confirmação/rotulo simulado).
- [ ] Criar propriedade/elements de exemplo via API existente com `attributes.simulated=true`.

### Task 6: AGD-070 exportacao
- [ ] Melhorar ação de exportar com resumo legível (GeoJSON já existe).

### Task 7: AGD-071 visual incremental
- [ ] Ajustes pequenos de CSS somente com build passando.

## Verificação
- [ ] `npm --prefix apps/web run lint`
- [ ] `npm --prefix apps/web run typecheck`
- [ ] `npm --prefix apps/web run test`
- [ ] `npm --prefix apps/web run build`
- [ ] `make lint typecheck test` (ou bloqueio registrado)
- [ ] `docker compose -f infra/docker-compose.yml config -q` (ou bloqueio registrado)

## Riscos
- AGD-067 séries temporais dependem de dados históricos reais; pode ficar como visualização do disponível + estado vazio honesto.
- Merge da branch AGD-061 remota requer rework (remove toggle de rótulos e introduz botões sem fluxo).
