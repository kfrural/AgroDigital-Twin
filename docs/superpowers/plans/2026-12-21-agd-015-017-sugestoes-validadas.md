# Sugestões territoriais rastreáveis e validadas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer o perímetro salvo gerar sugestões recortadas e rastreáveis de vegetação, água e construções, permitir que o produtor confirme, corrija, edite geometria ou rejeite essas sugestões, e sincronizar os cartões já prontos do board.

**Architecture:** Um serviço puro constrói sugestões a partir do snapshot de terreno cacheado, recorta cada feição pelo polígono da propriedade e devolve registros com fonte, data, método, confiança e flags de qualidade. Um endpoint autenticado faz o upsert idempotente por chave natural, e um endpoint de validação controla as transições de estado com autor e data. O frontend reusa o mapa e o formulário de elementos existentes para revisar e corrigir geometria.

**Tech Stack:** FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, PostGIS/GeoAlchemy2, Shapely, pytest, React, TypeScript, React Query, Vitest, React Router.

**Spec:** `docs/superpowers/specs/2026-12-21-agd-015-017-sugestoes-validadas-design.md`

## Global Constraints

- SRID 4326 para geometrias; área e perímetro calculados em UTM antes de virar hectares.
- Geometria inválida ou fora do perímetro retorna 422 na escrita do usuário; sugestão gerada fora do perímetro é recortada ou descartada com `quality_flags`.
- Todo dado criado tem `created_by`, `created_at` e `source_id` quando aplicável.
- Toda query de usuário filtra por `owner_id`/`property_id` do autenticado.
- Estados canônicos de sugestão: `pending_confirmation`, `confirmed`, `corrected`, `rejected`.
- `PATCH /elements/{id}` não aceita `validation_status`; só o endpoint de validação muda o estado.
- Vegetação, água e construções são observações e sugestões, nunca laudo, regularização, diagnóstico ou produtividade garantida.
- Dados simulados são marcados como simulados na fonte, no método e nos atributos.
- Sem Spark, Sedona, STAC real, modelos de IA complexos, sensores ou módulos V2/V3.
- Sem comentários no código; sem credenciais versionadas.
- Execução escolhida: `Native`, por delegação do usuário; implementar task-by-task nesta sessão, sem push e sem PR.
- Branch por issue a partir de `developer`: `docs/AGD-015-017-planejamento`, `feature/AGD-017-recorte-sugestoes`, `feature/AGD-015-sugestoes-rastreaveis`, `feature/AGD-016-validacao-no-mapa`, `chore/AGD-043-047-sync`. Task 3, Task 4 e Task 5 compartilham a branch `feature/AGD-016-validacao-no-mapa`.
- Criar a branch com `git checkout developer && git checkout -b <nome>` antes do primeiro edit da task correspondente; nunca editar código com a branch de outra issue ativa.
- Mover o cartão da issue para `Em Andamento` antes de editar; mover para `Concluído` após merge local em `developer`, sem PR.
- Verificação obrigatória por task: `make lint`, `make typecheck`, `make test` e os comandos do frontend quando a task tocar em `apps/web`; antes de declarar pronto, `docker compose --env-file .env -f infra/docker-compose.yml config -q`.

## Review Focus

- Sugestão que cruza ou fica fora do perímetro: precisa ser recortada ou descartada; testes `test_clip_to_property_*` na Task 1 e `test_build_suggestions_*` na Task 2.
- Reprocessamento da mesma cena: não pode duplicar nem sobrescrever decisão; testes `test_process_is_idempotent_for_pending_suggestions` e `test_process_keeps_decided_suggestion` na Task 2.
- Cliente tentando se auto-validar com `PATCH`: precisa retornar 422; teste `test_patch_cannot_set_validation_status` na Task 3.
- Correção sem alteração real não pode virar `corrected`; teste `test_validation_rejects_correction_without_change` na Task 3.
- Usuário de outro proprietário tentando processar ou validar: precisa retornar 404; testes `test_process_isolated_by_owner` na Task 2 e `test_validation_isolated_by_owner` na Task 3.

---

### Pre-flight: registrar spec e plano

- [ ] **Step 1: Criar a branch de documentação e commitar o planejamento**

```bash
git checkout developer
git checkout -b docs/AGD-015-017-planejamento
git add docs/superpowers/specs/2026-12-21-agd-015-017-sugestoes-validadas-design.md docs/superpowers/plans/2026-12-21-agd-015-017-sugestoes-validadas.md
git commit -m "docs(agd-015): planeja sugestoes validadas" -m "Refs: AGD-015"
git checkout developer
git merge --ff-only docs/AGD-015-017-planejamento
```

---

### Task 1: Recorte geométrico reutilizável (AGD-017)

**Files:**
- Modify: `apps/api/src/agrodigital/services/geometry.py`
- Modify: `apps/api/src/agrodigital/routers/elements.py`
- Test: `apps/api/tests/test_geometry.py`

**Interfaces:**
- Consumes: `as_geometry(value: dict[str, Any]) -> BaseGeometry` de `agrodigital.services.geometry`.
- Produces:
  - `clip_to_property(geometry: BaseGeometry, property_geometry: BaseGeometry) -> BaseGeometry`
  - A função preserva o maior `Polygon`, `LineString` ou `Point` resultante e levanta `ValueError("Element geometry must be inside the property")` quando o recorte fica vazio ou troca de tipo incompatível.

- [ ] **Step 1: Criar a branch da issue**

```bash
git checkout developer
git checkout -b feature/AGD-017-recorte-sugestoes
gh project item-edit 13 --owner @me --url "$(gh issue view 17 --json url --jq .url)" --field Status --value "Em Andamento"
```

- [ ] **Step 2: Escrever os testes que falham**

```python
from shapely.geometry import LineString, Point, box

from agrodigital.services.geometry import clip_to_property

PROPERTY = box(-43.94, -19.92, -43.93, -19.91)
```

Testes: `test_clip_to_property_keeps_contained_polygon` (polígono interno volta idêntico); `test_clip_to_property_clips_crossing_polygon` (polígono que cruza a borda volta contido em `PROPERTY`); `test_clip_to_property_clips_crossing_line` (`LineString` que entra e sai volta contida); `test_clip_to_property_rejects_outside_point` (`Point(-44.5, -20.5)` levanta `ValueError` com `inside the property`); `test_clip_to_property_returns_largest_polygon_from_collection` (interseção que gera `GeometryCollection` com dois polígonos devolve o maior).

- [ ] **Step 3: Rodar os testes e confirmar a falha**

Run: `cd apps/api && uv run pytest tests/test_geometry.py -v -k clip_to_property`
Expected: FAIL com `ImportError: cannot import name 'clip_to_property'`.

- [ ] **Step 4: Implementar `clip_to_property` em `services/geometry.py`**

Mover a lógica atual de `_clip_to_property` de `routers/elements.py` para o serviço, sem `HTTPException`. Manter a validação de tipos e o critério de maior geometria.

- [ ] **Step 5: Refatorar o router**

Em `routers/elements.py`, manter um wrapper HTTP `_clip_to_property` que chama `clip_to_property` e converte `ValueError` em `HTTPException(422, detail=str(exc))`. Os handlers `create_element`, `update_element` e a task de divisão de piquetes continuam usando o wrapper.

- [ ] **Step 6: Rodar os testes e confirmar a passagem**

Run: `cd apps/api && uv run pytest tests/test_geometry.py -v`
Expected: PASS, incluindo os cinco testes novos.

- [ ] **Step 7: Commitar e mesclar em `developer`**

```bash
git add apps/api/src/agrodigital/services/geometry.py apps/api/src/agrodigital/routers/elements.py apps/api/tests/test_geometry.py
git commit -m "fix(geo): recorta sugestoes ao perimeter da propriedade" -m "Refs: AGD-017"
git checkout developer
git merge --ff-only feature/AGD-017-recorte-sugestoes
gh project item-edit 13 --owner @me --url "$(gh issue view 17 --json url --jq .url)" --field Status --value "Concluído"
```

---

### Task 2: Geração idempotente de sugestões (AGD-015)

**Files:**
- Create: `apps/api/src/agrodigital/services/suggestions.py`
- Create: `apps/api/src/agrodigital/services/data_sources.py`
- Create: `apps/api/src/agrodigital/routers/processing.py`
- Modify: `apps/api/src/agrodigital/services/terrain.py`
- Modify: `apps/api/src/agrodigital/routers/properties.py`
- Modify: `apps/api/src/agrodigital/schemas.py`
- Modify: `apps/api/src/agrodigital/main.py`
- Test: `apps/api/tests/test_suggestion_service.py`
- Test: `apps/api/tests/integration/test_processing.py`
- Test: `apps/api/tests/test_terrain_service.py`

**Interfaces:**
- Consumes: `clip_to_property` da Task 1; `load_or_refresh_terrain(property_, session, settings, client)` de `agrodigital.services.terrain`; `get_owned_property` de `agrodigital.routers.properties`.
- Produces:
  - `SuggestionRecord` dataclass: `category: str`, `name: str | None`, `geometry: dict[str, Any]`, `source_name: str`, `source_url: str`, `license: str`, `method: str`, `confidence: Decimal`, `observed_at: datetime`, `attributes: dict[str, Any]`.
  - `PROCESSING_VERSION = "2026.12.21-sugestoes-v1"`
  - `build_suggestions(terrain: Mapping[str, Any], property_geometry: BaseGeometry, *, processed_at: datetime) -> list[SuggestionRecord]`
  - `get_or_create_data_source(session: Session, *, name: str, source_type: str, license_: str, acquired_at: datetime, version: str, metadata_: dict[str, Any]) -> DataSource`
  - `ProcessResult(BaseModel)` com `created: int`, `updated: int`, `skipped: int` e `suggestions: list[TerritoryElementRead]`; `POST /api/v1/properties/{property_id}/process` responde esse modelo.

- [ ] **Step 1: Criar a branch da issue**

```bash
git checkout developer
git checkout -b feature/AGD-015-sugestoes-rastreaveis
gh project item-edit 13 --owner @me --url "$(gh issue view 15 --json url --jq .url)" --field Status --value "Em Andamento"
```

- [ ] **Step 2: Escrever os testes que falham em `tests/test_suggestion_service.py`**

```python
from datetime import datetime, timezone
from shapely.geometry import box

from agrodigital.services.suggestions import PROCESSING_VERSION, build_suggestions

PROCESSED_AT = datetime(2026, 12, 21, 12, 0, tzinfo=timezone.utc)
PROPERTY = box(-43.94, -19.92, -43.93, -19.91)
```

Use um `terrain` mínimo com `sources`, `vegetation`, `water` e `buildings`, cada collection com `features` contendo `geometry`, `properties.osm_id`, `osm_type`, `osm_timestamp` e `tags`. Testes: `test_build_suggestions_maps_osm_categories` (vegetação poligonal vira `vegetation`; água poligonal vira `waterbody`; água linear vira `watercourse`; construção poligonal vira `building`; ponto de água vira `mina`); `test_build_suggestions_clips_and_flags_outside_feature` (feição que cruza o perímetro volta contida e com `quality_flags` contendo `clipped_to_property`); `test_build_suggestions_skips_empty_after_clip` (feição totalmente fora não aparece); `test_build_suggestions_labels_simulated_terrain` (`sources` com nome `simulado` gera `source_name="simulado"` e flag `simulado`); `test_build_suggestions_has_traceability_fields` (toda sugestão tem `source_name`, `source_url`, `license`, `method`, `confidence=0.5`, `observed_at`, `processing_version` em `attributes` e `suggestion_key` estável).

- [ ] **Step 3: Rodar os testes e confirmar a falha**

Run: `cd apps/api && uv run pytest tests/test_suggestion_service.py -v`
Expected: FAIL com `ModuleNotFoundError: No module named 'agrodigital.services.suggestions'`.

- [ ] **Step 4: Implementar os serviços**

Em `services/suggestions.py`, converter cada feature do snapshot em `SuggestionRecord`, usando `as_geometry` + `clip_to_property`, descartando recortes vazios. Em `services/data_sources.py`, criar ou buscar `DataSource` pelo `name`. Não gerar `HTTPException` nos serviços.

- [ ] **Step 5: Estender o snapshot de terreno com construções**

Em `services/terrain.py`, adicionar `BUILDING_TAGS = ("building",)`, função `_is_building`, incluir construções na query Overpass e devolver `buildings` como terceira collection. Em `schemas.py`, `TerrainSnapshotRead` ganha `buildings: dict[str, Any]` com `default_factory=dict`. Atualizar `tests/test_terrain_service.py` para a nova tupla de quatro valores.

- [ ] **Step 6: Escrever os testes de integração em `tests/integration/test_processing.py`**

Use os overrides de `get_db` e `get_current_user` do arquivo `tests/integration/test_elements.py` como modelo. Testes: `test_process_creates_traceable_suggestions` (snapshot mockado com duas feições, resposta `created=2`, elementos no banco com `validation_status="pending_confirmation"`, `created_by`, `source_id`, `attributes.suggestion_key` e geometria dentro do polígono); `test_process_is_idempotent_for_pending_suggestions` (segunda chamada com o mesmo snapshot responde `created=0`, `updated=2` e conta permanece 2); `test_process_keeps_decided_suggestion` (marcar uma sugestão como `confirmed` no banco, reprocessar, resposta `skipped=1` e estado permanece); `test_process_isolated_by_owner` (outro usuário recebe 404 e nenhum elemento é criado).

- [ ] **Step 7: Implementar o endpoint e a inclusão do router**

Criar `routers/processing.py` com `POST /properties/{property_id}/process`. Carregar o snapshot via `load_or_refresh_terrain`, chamar `build_suggestions`, registrar a fonte e fazer upsert comparando `attributes["suggestion_key"]` dos elementos já carregados da propriedade. Registrar o router em `main.py`. Em `routers/properties.py`, trocar o status das inferências existentes para `pending_confirmation`, anexar `source_id` das fontes IBGE/INCRA via `get_or_create_data_source`, incluir metadados de licença e `processing_version` nos atributos e ampliar `_inferences` para devolver também elementos com `validation_status="pending_confirmation"`.

- [ ] **Step 8: Rodar os testes**

Run: `cd apps/api && uv run pytest tests/test_suggestion_service.py tests/test_terrain_service.py tests/integration/test_processing.py tests/integration/test_property_territory.py -v`
Expected: PASS.

- [ ] **Step 9: Commitar e mesclar em `developer`**

```bash
git add apps/api/src/agrodigital apps/api/tests
git commit -m "feat(api): gera sugestoes territoriais rastreaveis" -m "Refs: AGD-015"
git checkout developer
git merge --ff-only feature/AGD-015-sugestoes-rastreaveis
gh project item-edit 13 --owner @me --url "$(gh issue view 15 --json url --jq .url)" --field Status --value "Concluído"
```

---

### Task 3: Transição controlada de validação (AGD-016, backend)

**Files:**
- Modify: `apps/api/src/agrodigital/models.py`
- Modify: `apps/api/src/agrodigital/schemas.py`
- Modify: `apps/api/src/agrodigital/routers/elements.py`
- Modify: `apps/api/src/agrodigital/routers/properties.py`
- Create: `apps/api/src/agrodigital/services/validation.py`
- Create: `apps/api/migrations/versions/0004_suggestion_validation.py`
- Test: `apps/api/tests/test_validation_service.py`
- Test: `apps/api/tests/integration/test_validation.py`
- Test: `apps/api/tests/integration/test_elements.py`

**Interfaces:**
- Consumes: `clip_to_property` da Task 1; `_get_owned_element` de `routers/elements.py`.
- Produces:
  - `ValidationTransitionError(ValueError)`
  - `validate_transition(current_status: str, target_status: Literal["confirmed", "corrected", "rejected"], changed_fields: set[str]) -> None`
  - `POST /api/v1/properties/{property_id}/elements/{element_id}/validation` com corpo `ElementValidationCreate` e resposta `TerritoryElementRead`.
  - `TerritoryElementRead` passa a incluir `validated_by: UUID | None` e `validated_at: datetime | None`.

- [ ] **Step 1: Criar a branch da issue**

```bash
git checkout developer
git checkout -b feature/AGD-016-validacao-no-mapa
gh project item-edit 13 --owner @me --url "$(gh issue view 16 --json url --jq .url)" --field Status --value "Em Andamento"
```

- [ ] **Step 2: Escrever os testes que falham em `tests/test_validation_service.py`**

```python
import pytest
from agrodigital.services.validation import ValidationTransitionError, validate_transition
```

Testes: `test_confirm_pending_suggestion`; `test_reject_pending_suggestion`; `test_correct_pending_suggestion_with_change`; `test_validation_rejects_correction_without_change` (`changed_fields=set()` levanta `ValidationTransitionError` com `alterar`); `test_validation_rejects_confirmation_with_changes`; `test_validation_rejects_already_decided_suggestion` (`current_status="confirmed"`); `test_validation_rejects_unknown_status`.

- [ ] **Step 3: Rodar os testes e confirmar a falha**

Run: `cd apps/api && uv run pytest tests/test_validation_service.py -v`
Expected: FAIL com `ModuleNotFoundError: No module named 'agrodigital.services.validation'`.

- [ ] **Step 4: Implementar o serviço de transição**

`validate_transition` aceita apenas `pending_confirmation` como estado atual; `corrected` exige pelo menos um campo alterado; `confirmed` e `rejected` exigem `changed_fields` vazio.

- [ ] **Step 5: Atualizar modelo e migration**

Em `models.py`, `TerritoryElement.__table_args__` ganha `CheckConstraint("validation_status IN ('pending_confirmation','confirmed','corrected','rejected')", name="ck_territory_elements_validation_status")`; a coluna `validated_at` é `DateTime(timezone=True)` anulável. Em `0004_suggestion_validation.py`: adicionar `validated_at`, converter `pending` → `pending_confirmation` e `validated` → `confirmed`, criar o check constraint; `downgrade` reverte a ordem. Atualizar fixtures que usam `validation_status="validated"` para `"confirmed"`.

- [ ] **Step 6: Atualizar schemas e routers**

Em `schemas.py`, remover `validation_status` de `TerritoryElementUpdate`, adicionar `ElementValidationCreate` com `status` literal e campos opcionais `geometry`, `name`, `category`, `attributes`, e adicionar `validated_by`/`validated_at` em `TerritoryElementRead`. Em `routers/elements.py`, atualizar `_element_read`, implementar o endpoint de validação aplicando geometria recortada, campos alterados, `validated_by=current_user.id`, `validated_at=now(timezone.utc)` e `updated_by=current_user.id`. Em `routers/properties.py`, atualizar `_element_read` com os novos campos.

- [ ] **Step 7: Escrever os testes de integração em `tests/integration/test_validation.py`**

Testes: `test_validation_confirms_suggestion_and_records_actor`; `test_validation_persists_edited_geometry` (enviar novo `Polygon` dentro do perímetro, resposta `corrected` e geometria lida do banco igual à enviada); `test_validation_rejects_geometry_outside_property` (422, estado inalterado); `test_patch_cannot_set_validation_status` (enviar `validation_status` via PATCH retorna 422); `test_validation_isolated_by_owner` (outro usuário recebe 404). Atualizar `test_elements.py` para não depender mais de PATCH com `validation_status`.

- [ ] **Step 8: Rodar os testes e a migration local**

Run: `cd apps/api && uv run pytest tests/test_validation_service.py tests/integration/test_validation.py tests/integration/test_elements.py -v`
Run: `make migrate`
Expected: PASS.

- [ ] **Step 9: Commitar na branch AGD-016**

```bash
git add apps/api/src/agrodigital apps/api/migrations apps/api/tests
git commit -m "feat(api): valida sugestoes com autor e data" -m "Refs: AGD-016"
```

---

### Task 4: Revisão e correção no mapa (AGD-016, frontend)

**Files:**
- Modify: `apps/web/src/lib/elementCategories.ts`
- Modify: `apps/web/src/lib/formatters.ts`
- Modify: `apps/web/src/lib/schemas.ts`
- Modify: `apps/web/src/types/api.ts`
- Modify: `apps/web/src/hooks/useElements.ts`
- Modify: `apps/web/src/components/SuggestionReview.tsx`
- Modify: `apps/web/src/pages/ElementCategoryPage.tsx`
- Modify: `apps/web/src/styles/app.css`
- Test: `apps/web/src/hooks/useElements.test.tsx`
- Test: `apps/web/src/components/SuggestionReview.test.tsx`
- Test: `apps/web/src/pages/ElementCategoryPage.test.tsx`

**Interfaces:**
- Consumes: `POST /properties/{propertyId}/elements/{elementId}/validation` da Task 3; `TerritoryElement` com `validation_status`, `attributes`, `validated_by` e `validated_at`.
- Produces:
  - `TerritoryElementValidationPayload = { status: "confirmed" | "corrected" | "rejected"; geometry?: GeoJsonGeometry; name?: string | null; category?: string; attributes?: Record<string, unknown> }`
  - `useValidateElement(): UseMutationResult<TerritoryElement, Error, { propertyId: string; elementId: string; payload: TerritoryElementValidationPayload }>`
  - Categorias `vegetation`, `waterbody`, `watercourse` e `building` com `selectionMode` e cor próprios.

- [ ] **Step 1: Escrever os testes que falham**

Em `SuggestionReview.test.tsx`: renderizar duas sugestões (`pending_confirmation` e `confirmed`), afirmar que a pendente mostra origem, data, método, confiança e os três botões, e que confirmar chama `apiPost` com `/validation` e `status: "confirmed"`. Em `useElements.test.tsx`: `useValidateElement` chama o endpoint correto e invalida `elements` e `property`. Em `ElementCategoryPage.test.tsx`: abrir `?edit=<id>` carrega a sugestão e salvar envia `status: "corrected"` com a geometria alterada.

- [ ] **Step 2: Rodar os testes e confirmar a falha**

Run: `npm --prefix apps/web run test -- --run src/components/SuggestionReview.test.tsx src/hooks/useElements.test.tsx src/pages/ElementCategoryPage.test.tsx`
Expected: FAIL por ausência de `useValidateElement` e das novas categorias.

- [ ] **Step 3: Implementar contrato, hook e formatadores**

Adicionar as quatro categorias em `elementCategories.ts`; adicionar `validated_by`/`validated_at` e o payload de validação em `types/api.ts`; estender `territoryElementSchema` e criar `territoryElementValidationSchema` em `lib/schemas.ts`; trocar os rótulos em `formatters.ts` para `pending_confirmation`, `confirmed`, `corrected`, `rejected`, mantendo aliases para `pending`/`validated`; adicionar `useValidateElement` em `hooks/useElements.ts` invalidando as mesmas queries dos hooks existentes.

- [ ] **Step 4: Implementar a revisão no componente**

`SuggestionReview` usa `useValidateElement`, lê `source_name`, `license`, `quality_flags` e `simulated` de `attributes`, mostra erro inline em `role="alert"` em vez de `alert()`, e usa `useNavigate` para levar "Corrigir" a `/propriedades/{propertyId}/elementos/{category}?edit={id}`.

- [ ] **Step 5: Implementar a correção com geometria persistida**

Em `ElementCategoryPage`, ler `edit` com `useSearchParams`; quando os elementos carregarem, chamar `startEdit` para o ID informado; no submit de uma sugestão `pending_confirmation`, chamar `useValidateElement` com `status: "corrected"`, `geometry: values.geometry`, `name` e `category`; manter `useUpdateElement` para elementos manuais. Adicionar estilos para o badge `validation-badge--pending_confirmation` em `app.css`.

- [ ] **Step 6: Rodar os testes e verificar o frontend**

Run: `npm --prefix apps/web run test -- --run src/components/SuggestionReview.test.tsx src/hooks/useElements.test.tsx src/pages/ElementCategoryPage.test.tsx`
Run: `npm --prefix apps/web run lint && npm --prefix apps/web run typecheck`
Expected: PASS.

- [ ] **Step 7: Commitar na branch AGD-016**

```bash
git add apps/web/src docs/project/issues.csv
git commit -m "feat(web): revisa e corrige sugestoes no mapa" -m "Refs: AGD-016"
```

---

### Task 5: Fechar interações inacabadas do workspace

**Files:**
- Modify: `apps/web/src/components/PropertyDrawingViewer.tsx`
- Modify: `apps/web/src/pages/PropertyPage.tsx`
- Modify: `apps/web/src/pages/PropertyWorkspacePage.tsx`
- Modify: `apps/web/src/pages/PropertyDetailPage.tsx`
- Modify: `apps/web/src/components/ElementList.tsx`
- Modify: `apps/web/src/types/api.ts`
- Test: `apps/web/src/pages/PropertyWorkspacePage.test.tsx`
- Test: `apps/web/src/components/PropertyDrawingViewer.test.tsx`

**Interfaces:**
- Consumes: `useElements` da Task 4 e `Property` com `inferences` enriquecidas da Task 2.
- Produces: `WorkspaceView = "painel" | "desenho" | "analise"`; `PropertyDrawingViewer` recebe `areaType?: string` e usa a cor/legenda da categoria.

- [ ] **Step 1: Escrever os testes que falham**

Em `PropertyWorkspacePage.test.tsx`, abrir `/propriedades/:id?view=desenho` e afirmar que a aba "Desenho" está selecionada e o visor de desenho aparece. Em `PropertyDrawingViewer.test.tsx`, passar `areaType="paddock"` e afirmar que a legenda mostra "Piquete".

- [ ] **Step 2: Rodar os testes e confirmar a falha**

Run: `npm --prefix apps/web run test -- --run src/pages/PropertyWorkspacePage.test.tsx src/components/PropertyDrawingViewer.test.tsx`
Expected: FAIL porque `view=desenho` cai em `painel` e `areaType` é descartado.

- [ ] **Step 3: Implementar**

Adicionar a terceira aba no workspace e renderizar `PropertyDrawingView` em largura integral quando `view === "desenho"`. Fazer `PropertyDetailPage` redirecionar para `?view=desenho` sem cair em `painel`. Passar `areaType` de `PropertyPage` para `PropertyDrawingViewer` e remover `void areaType`. Expor `created_by` no tipo `TerritoryElement` e exibir "Registrado por" em `ElementList` quando presente.

- [ ] **Step 4: Rodar os testes e verificar o frontend**

Run: `npm --prefix apps/web run test -- --run src/pages/PropertyWorkspacePage.test.tsx src/components/PropertyDrawingViewer.test.tsx && npm --prefix apps/web run lint && npm --prefix apps/web run typecheck && npm --prefix apps/web run build`
Expected: PASS, com o aviso pré-existente de chunk acima de 500 kB.

- [ ] **Step 5: Commitar na branch AGD-016**

```bash
git add apps/web/src
git commit -m "fix(web): fecha aba de desenho e rastreabilidade de elementos" -m "Refs: AGD-016"
```

---

### Task 6: Documentação, board e verificação final

**Files:**
- Modify: `docs/README.md`
- Modify: `docs/architecture/api.md`
- Modify: `docs/data/qualidade-rastreabilidade.md`
- Modify: `docs/project/kanban.md`
- Test: nenhum; esta task consolida evidências das tasks anteriores.

**Interfaces:**
- Consumes: contratos das Tasks 1 a 5.
- Produces: documentação atualizada, issues AGD-015/016/017/043/047 fechadas e cartões correspondentes em `Concluído`.

- [ ] **Step 1: Atualizar a documentação**

Adicionar ao índice `docs/README.md` o spec e o plano novos. Documentar em `docs/architecture/api.md` os dois endpoints (`/process` e `/validation`) e a remoção de `validation_status` do PATCH. Em `docs/data/qualidade-rastreabilidade.md`, registrar `validated_by`, `validated_at`, `processing_version` e `quality_flags` aplicados a sugestões. Em `docs/project/kanban.md`, registrar o estado real do board.

- [ ] **Step 2: Sincronizar AGD-043 e AGD-047**

```bash
for number in 43 47; do
  gh project item-edit 13 --owner @me --url "$(gh issue view "$number" --json url --jq .url)" --field Status --value "Concluído"
  gh issue close "$number"
done
```

- [ ] **Step 3: Rodar a verificação completa**

```bash
make lint && make typecheck && make test
docker compose --env-file .env -f infra/docker-compose.yml config -q
npm --prefix apps/web run lint && npm --prefix apps/web run typecheck && npm --prefix apps/web run test -- --run && npm --prefix apps/web run build
git diff --check
```

Expected: todos os comandos com exit 0; testes backend sem novas falhas; testes frontend PASS; avisos pré-existentes permitidos.

- [ ] **Step 4: Fechar issues e cartões da entrega**

```bash
for number in 15 16 17; do
  gh issue close "$number"
  gh project item-edit 13 --owner @me --url "$(gh issue view "$number" --json url --jq .url)" --field Status --value "Concluído"
done
gh project item-list 13 --owner @me --format json --limit 100 | jq -r '.items[] | select(.content.number == 15 or .content.number == 16 or .content.number == 17 or .content.number == 43 or .content.number == 47) | [.content.number, .status] | @tsv'
```

Expected: as cinco issues com cartão em `Concluído`.

- [ ] **Step 5: Merge local em `developer`, sem push**

```bash
git checkout developer
git merge --ff-only feature/AGD-017-recorte-sugestoes
git merge --ff-only feature/AGD-015-sugestoes-rastreaveis
git merge --ff-only feature/AGD-016-validacao-no-mapa
git merge --ff-only chore/AGD-043-047-sync
```

- [ ] **Step 6: Commitar documentação e registrar o estado final**

```bash
git add docs/
git commit -m "docs(agd-015): registra ciclo de sugestoes validadas" -m "Refs: AGD-015"
git status --short --branch
```
