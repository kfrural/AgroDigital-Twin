# Indicadores espectrais rastreáveis Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer o NDVI/NDWI calculado pelo pipeline chegar à API como observação rastreável, idempotente e rotulada, visível no painel existente.

**Architecture:** Um serviço puro valida e normaliza os registros do Parquet; um endpoint interno protegido por token de serviço faz o upsert com as mesmas regras de domínio da API, sem exigir que o pipeline seja dono da propriedade. A task `persist_indicators` do DAG envia o lote por HTTP; fixtures determinísticas e um seed opcional permitem demonstrar o ciclo com dados simulados.

**Tech Stack:** FastAPI, Pydantic v2, SQLAlchemy 2.0, PostGIS/GeoAlchemy2, Airflow 2.x, pandas/pyarrow, httpx, pytest.

**Spec:** `docs/superpowers/specs/2026-12-18-agd-012-indicadores-rastreaveis-design.md`

## Global Constraints

- SRID 4326 para geometrias; área e perímetro calculados em UTM antes de virar hectares.
- Geometria inválida retorna 422 com mensagem clara; nunca 500.
- Todo dado criado tem `created_by`, `created_at` e `source_id` quando aplicável.
- Toda query de usuário filtra por `owner_id`/`property_id` do autenticado.
- NDVI/NDWI são observações de apoio, nunca diagnóstico, produtividade ou rutina sanitária.
- Dados simulados são marcados como simulados na fonte e no método.
- Sem Spark, Sedona, STAC real, COG, modelos de IA complexos ou sensores físicos.
- Sem comentários no código; sem credenciais ou tokens versionados — apenas placeholders em `.env.example`.
- Branch `feature/AGD-012-indicadores-rastreaveis` a partir de `developer`; PR somente para `developer`; sem push sem pedido.
- Cartão AGD-012 em `Em Andamento` antes de editar; mover para `Revisão` ao abrir PR e `Concluído` após merge.
- Verificação obrigatória: `make lint`, `make typecheck`, `make test`, `docker compose --env-file .env -f infra/docker-compose.yml config -q`; no frontend, `npm --prefix apps/web run lint`, `typecheck`, `test`, `build`.

## Review Focus

- `NaN`/`inf` no Parquet: a linha não pode virar indicador; teste `test_parse_rejects_non_finite_value` na Task 1.
- Talhão fora do perímetro ou ID desconhecido: 422 sem persistência; testes `test_parse_rejects_element_outside_property` e `test_parse_rejects_unknown_element` na Task 1.
- Token de serviço ausente/errado: 401 e nenhuma escrita; teste `test_require_service_token_rejects_missing_and_wrong_token` na Task 2.
- Segunda execução do DAG: atualizar em vez de duplicar; teste `test_ingest_updates_existing_indicator_without_duplicating` na Task 2.
- Observação simulada sem rótulo: fonte `simulado` e método explícito no payload; teste `test_build_indicator_payload_labels_simulated_source` na Task 4.

---

### Task 1: Serviço puro de normalização de indicadores

**Files:**
- Create: `apps/api/src/agrodigital/services/indicators.py`
- Test: `apps/api/tests/test_indicator_service.py`

**Interfaces:**
- Consumes: `IndicatorCreate` de `agrodigital.schemas` (`element_id`, `source_id`, `code`, `value`, `unit`, `period_start`, `period_end`, `method`); `BaseGeometry` do Shapely; `as_geometry` de `agrodigital.services.geometry`.
- Produces:
  - `IndicatorRecordError(ValueError)`
  - `parse_indicator_record(property_id: UUID, record: Mapping[str, Any], *, property_geometry: BaseGeometry, element_geometries: Mapping[UUID, BaseGeometry]) -> IndicatorCreate`
  - `indicator_natural_key(property_id: UUID, payload: IndicatorCreate) -> tuple[str, str | None, str, str | None, str | None]` com a ordem `(property_id, element_id, code, period_start_iso, source_id)`.

- [ ] **Step 1: Escrever os testes que falham**

```python
from datetime import datetime, UTC
from uuid import UUID
from shapely.geometry import box
import pytest
from agrodigital.services.indicators import (
    IndicatorRecordError,
    indicator_natural_key,
    parse_indicator_record,
)

PROPERTY_ID = UUID("33333333-3333-4333-8333-333333333333")
ELEMENT_ID = UUID("66666666-6666-4666-8666-666666666661")
SOURCE_ID = UUID("44444444-4444-4444-8444-444444444444")
PROPERTY = box(0, 0, 0.01, 0.01)
ELEMENTS = {ELEMENT_ID: box(0.001, 0.001, 0.005, 0.005)}
RECORD = {
    "property_id": str(PROPERTY_ID),
    "element_id": str(ELEMENT_ID),
    "source_id": str(SOURCE_ID),
    "code": "NDVI",
    "value": 0.62,
    "unit": "ratio",
    "observed_at": "2026-01-01T00:00:00+00:00",
    "method": "NDVI_sentinel2_zonal_mean",
}
```

Testes: `test_parse_accepts_valid_record` (campos iguais a `RECORD`; `period_start == datetime(2026, 1, 1, tzinfo=UTC)`, `period_end is None`); `test_parse_rejects_non_finite_value` (`float("nan")` e `float("inf")`, mensagem contém `finite`); `test_parse_rejects_value_outside_index_range` (1.5); `test_parse_rejects_unknown_code` (`"NDBI"`); `test_parse_rejects_element_outside_property` (elemento `box(1, 1, 2, 2)`); `test_parse_rejects_unknown_element`; `test_parse_rejects_property_mismatch` (`property_id` diferente do argumento); `test_parse_rejects_invalid_source_uuid`; `test_parse_rejects_missing_observed_at`; `test_natural_key_is_stable_for_same_observation` (duas chamadas com o mesmo `RECORD` produzem a mesma chave; mudar `method` não altera a chave; mudar `observed_at` altera).

- [ ] **Step 2: Rodar os testes e confirmar a falha**

Run: `PYTHONPATH=apps/api/src python3 -m pytest apps/api/tests/test_indicator_service.py -v`
Expected: FAIL com `ModuleNotFoundError: agrodigital.services.indicators`.

- [ ] **Step 3: Implementar o serviço**

`parse_indicator_record` valida, nesta ordem: `property_id` do registro igual ao argumento; `source_id` UUID válido; `code` em `{"NDVI", "NDWI"}`; `value` finito e em `[-1, 1]`; `unit == "ratio"`; `observed_at` parseado por `datetime.fromisoformat` com `Z` convertido para `+00:00`, timezone obrigatório; `element_id` presente em `element_geometries` e contido em `property_geometry` via `property_geometry.covers(element_geometries[element_id])`. Levantar `IndicatorRecordError` com mensagem em inglês descrevendo o campo. `period_end` permanece `None`. `method` é copiado sem alteração. `indicator_natural_key` usa `payload.period_start.isoformat() if payload.period_start else None` e `str(payload.source_id) if payload.source_id else None`.

- [ ] **Step 4: Rodar os testes e confirmar a passagem**

Run: `PYTHONPATH=apps/api/src python3 -m pytest apps/api/tests/test_indicator_service.py -v`
Expected: 11 passed.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/agrodigital/services/indicators.py apps/api/tests/test_indicator_service.py
git commit -m "feat(api): valida registros de indicadores espectrais"
```

### Task 2: Endpoint interno de ingestão idempotente

**Files:**
- Modify: `apps/api/src/agrodigital/schemas.py` (após `IndicatorList`)
- Modify: `apps/api/src/agrodigital/config.py`
- Modify: `apps/api/src/agrodigital/main.py`
- Create: `apps/api/src/agrodigital/routers/internal.py`
- Test: `apps/api/tests/test_internal_indicators.py`
- Test: `apps/api/tests/integration/test_internal_indicators.py`

**Interfaces:**
- Consumes: `parse_indicator_record`, `indicator_natural_key`, `IndicatorRecordError` da Task 1; `Indicator` e `Property` de `models`; `to_shape` de `geoalchemy2.shape`.
- Produces:
  - `InternalIndicatorRecord`: `IndicatorCreate` com `property_id: UUID`, `source_id: UUID` e `observed_at: datetime` obrigatórios.
  - `InternalIndicatorBatch(BaseModel)` com `records: list[InternalIndicatorRecord]`
  - `InternalIndicatorResult(BaseModel)`: `created: int`, `updated: int`
  - `require_service_token(x_service_token: str | None = Header(default=None, alias="X-Service-Token"), settings: Settings = Depends(get_settings)) -> None`
  - `ingest_indicators(payload: InternalIndicatorBatch, session: Session = Depends(get_db), _: None = Depends(require_service_token)) -> InternalIndicatorResult`

- [ ] **Step 1: Escrever testes que falham**

```python
from agrodigital.config import Settings
from agrodigital.routers.internal import require_service_token
from fastapi import HTTPException
import pytest

def test_require_service_token_rejects_missing_and_wrong_token() -> None:
    settings = Settings(_env_file=None, indicator_service_token="segredo-de-teste")
    require_service_token("segredo-de-teste", settings)
    for value in (None, "errado"):
        with pytest.raises(HTTPException) as exc:
            require_service_token(value, settings)
        assert exc.value.status_code == 401
```

Integration test (`pytestmark = pytest.mark.integration`, fixtures `db_session`, `client` conforme `test_prospects.py`, com `app.dependency_overrides[get_settings]` retornando `Settings(_env_file=None, indicator_service_token="segredo-de-teste")`): `test_ingest_creates_pending_indicators` (seed de `User`, `Property` com `from_shape(box(0,0,0.01,0.01), srid=4326)`, `TerritoryElement` e `DataSource`; POST com um registro NDVI; espera 200, `created == 1`, `updated == 0`; lê o `Indicator` e confere `validation_status == "pending"`, `source_id`, `period_start`, `method`); `test_ingest_updates_existing_indicator_without_duplicating` (POST duas vezes com o mesmo `observed_at` e valor diferente; segunda resposta `created == 0`, `updated == 1`; count de `Indicator` == 1 e valor atualizado); `test_ingest_rejects_element_outside_property` (elemento fora do polígono; espera 422 e nenhum indicador); `test_ingest_rejects_wrong_token` (espera 401).

- [ ] **Step 2: Rodar os testes e confirmar a falha**

Run: `PYTHONPATH=apps/api/src python3 -m pytest apps/api/tests/test_internal_indicators.py -v`
Expected: FAIL com `ModuleNotFoundError: agrodigital.routers.internal`.

- [ ] **Step 3: Implementar schemas, config e router**

Em `config.py`, adicionar `indicator_service_token: str | None = None`. Em `schemas.py`, definir os três modelos acima; `InternalIndicatorRecord` herda `IndicatorCreate` e sobrescreve `property_id`, `source_id` e `observed_at` como obrigatórios, com `@field_validator` convertendo `Z` em `+00:00`; `InternalIndicatorBatch` é um `BaseModel` com o campo `records`, porque `RootModel` não aceita corpo envelope no FastAPI. Em `routers/internal.py`: `require_service_token` compara em tempo constante com `secrets.compare_digest` e levanta `HTTPException(401, "Invalid service token")` quando a configuração é `None` ou o cabeçalho é diferente; `ingest_indicators` agrupa registros por `property_id`, carrega `Property` e `DataSource` com `session.get`, carrega elementos da propriedade com `select(TerritoryElement).where(...)` e converte geometrias com `to_shape`, chama `parse_indicator_record` para cada registro (convertendo `record.observed_at` para string ISO no campo `observed_at`), faz upsert consultando `Indicator` pela chave natural e atualizando apenas `value`, `method` e `validation_status="pending"` quando existir; em caso de `IndicatorRecordError`, levantar `HTTPException(422, str(exc))`. Registrar `internal.router` em `main.py` com `prefix=settings.api_v1_prefix`.

- [ ] **Step 4: Rodar os testes e confirmar a passagem**

Run: `PYTHONPATH=apps/api/src python3 -m pytest apps/api/tests/test_internal_indicators.py -v`
Expected: 1 passed.

Run (se `DATABASE_URL` apontar para PostGIS disponível): `PYTHONPATH=apps/api/src DATABASE_URL="$DATABASE_URL" python3 -m pytest apps/api/tests/integration/test_internal_indicators.py -v -m integration`
Expected: 4 passed. Se não houver PostGIS, registrar o bloqueio explicitamente.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/agrodigital/schemas.py apps/api/src/agrodigital/config.py apps/api/src/agrodigital/main.py apps/api/src/agrodigital/routers/internal.py apps/api/tests/test_internal_indicators.py apps/api/tests/integration/test_internal_indicators.py
git commit -m "feat(api): adiciona ingestao interna de indicadores"
```

### Task 3: Auditoria no endpoint de usuário

**Files:**
- Modify: `apps/api/src/agrodigital/routers/indicators.py:37-70`
- Test: `apps/api/tests/integration/test_indicators.py`

**Interfaces:**
- Consumes: `get_current_user`, `get_owned_property`, `_indicator_read` do próprio módulo.
- Produces: `create_indicator` passa a gravar `created_by=current_user.id` e `validation_status="pending"`.

- [ ] **Step 1: Escrever o teste que falha**

Integration test com as mesmas fixtures de `test_prospects.py`: `test_user_created_indicator_is_pending_and_audited` — cria usuário e propriedade, faz POST autenticado em `/api/v1/properties/{id}/indicators` com `code="NDVI"`, `value=0.5`, `unit="ratio"`, `source_id` de um `DataSource` semeado; espera 201, `validation_status == "pending"`, `created_by == str(user.id)` via leitura direta do `Indicator`.

- [ ] **Step 2: Rodar o teste e confirmar a falha**

Run: `PYTHONPATH=apps/api/src DATABASE_URL="$DATABASE_URL" python3 -m pytest apps/api/tests/integration/test_indicators.py -v -m integration`
Expected: FAIL — `validation_status` é `"validated"` e `created_by` é `None`.

- [ ] **Step 3: Ajustar o router**

Substituir `validation_status="validated"` por `validation_status="pending"` e adicionar `created_by=current_user.id` na construção de `Indicator`.

- [ ] **Step 4: Rodar o teste e confirmar a passagem**

Run: o mesmo comando do Step 2.
Expected: 1 passed.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/agrodigital/routers/indicators.py apps/api/tests/integration/test_indicators.py
git commit -m "fix(api): audita e marca como pendente indicador do usuario"
```

### Task 4: Persistência no DAG compute_indicators

**Files:**
- Create: `pipelines/geo/indicator_payload.py`
- Modify: `pipelines/dags/compute_indicators.py`
- Modify: `pipelines/requirements.txt`
- Modify: `.env.example`
- Test: `pipelines/tests/test_compute_indicators.py`

**Interfaces:**
- Consumes: o DAG envia `{"records": [...]}` ao endpoint da Task 2, com `property_id`, `element_id`, `source_id`, `code`, `value`, `unit`, `observed_at` e `method` em cada registro.
- Produces:
  - `build_indicator_payload(records: Sequence[Mapping[str, Any]], *, source_id: str, observed_at: str) -> dict[str, list[dict[str, Any]]]`
  - `load_indicator_records(path: str) -> list[dict[str, Any]]` (importa pandas apenas quando chamado)
  - `persist_to_api(payload: Mapping[str, Any], *, api_url: str, token: str, client: httpx.Client | None = None) -> str`
  - `persist_indicators(**context: Any) -> str` no DAG, pulando o POST quando `AGRODIGITAL_API_URL`, `AGRODIGITAL_SERVICE_TOKEN` ou `AGRODIGITAL_INDICATOR_SOURCE_ID` não estão definidos.
  - `compute_plot_indices` passa a usar `observed_at = os.environ.get("INDICATOR_OBSERVED_AT") or str(context["ds"])`, normalizado para `YYYY-MM-DDT00:00:00+00:00`, e grava `source` em cada registro conforme `INDICATOR_SOURCE_LABEL`.

- [ ] **Step 1: Escrever testes que falham**

```python
import json
from typing import Any

import httpx

from geo.indicator_payload import build_indicator_payload, persist_to_api

RECORD = {
    "property_id": "33333333-3333-4333-8333-333333333333",
    "element_id": "66666666-6666-4666-8666-666666666661",
    "code": "NDVI", "value": 0.62, "unit": "ratio",
    "method": "NDVI_sentinel2_zonal_mean", "source": "simulado",
    "observed_at": "2026-01-01T00:00:00+00:00",
}

def test_build_indicator_payload_labels_simulated_source() -> None:
    payload = build_indicator_payload(
        [RECORD],
        source_id="44444444-4444-4444-8444-444444444444",
        observed_at="2026-01-01T00:00:00+00:00",
    )
    record = payload["records"][0]
    assert set(payload) == {"records"}
    assert record["source_id"] == "44444444-4444-4444-8444-444444444444"
    assert record["observed_at"] == "2026-01-01T00:00:00+00:00"
    assert record["method"] == "[simulado] NDVI_sentinel2_zonal_mean"
    assert "source" not in record
```

`test_build_indicator_payload_drops_non_finite_values` (linhas com `NaN`/`inf` são descartadas); `test_persist_to_api_posts_with_token` (usa `httpx.Client(transport=httpx.MockTransport(handler))`, captura a requisição e confirma URL `http://api:8000/api/v1/internal/indicators`, cabeçalho `X-Service-Token: token`, corpo com um registro e retorno `"ok"`); `test_persist_to_api_raises_on_error_status` (resposta 500 gera `httpx.HTTPStatusError`).

- [ ] **Step 2: Rodar os testes e confirmar a falha**

Run: `PYTHONPATH=pipelines python3 -m pytest pipelines/tests/test_compute_indicators.py -v`
Expected: FAIL com `ModuleNotFoundError: No module named 'geo.indicator_payload'`.

- [ ] **Step 3: Implementar o módulo puro e a task**

`build_indicator_payload` descarta valores não finitos, injeta `source_id`/`observed_at`, prefixa `method` com `[simulado] ` quando `source == "simulado"` e devolve `{"records": registros}` no formato de `InternalIndicatorBatch`. `load_indicator_records` importa pandas sob demanda e devolve `frame.to_dict(orient="records")`. `persist_to_api` usa `httpx.Client(timeout=30.0)` quando não recebe um client, posta em `{api_url}/internal/indicators` com `X-Service-Token` e chama `raise_for_status()`. No DAG, `persist_indicators` lê o XCom, monta o payload e pula o POST quando `AGRODIGITAL_API_URL`, `AGRODIGITAL_SERVICE_TOKEN` ou `AGRODIGITAL_INDICATOR_SOURCE_ID` não estão definidos; `compute_plot_indices` usa `_observation_timestamp(context)` e grava `source` conforme `INDICATOR_SOURCE_LABEL`. Registrar `persist_task` depois de `validate_task` (`validate_task >> persist_task`). Adicionar `httpx>=0.27` a `pipelines/requirements.txt`. Em `.env.example`, adicionar `INDICATOR_SOURCE_LABEL=simulado`, `AGRODIGITAL_API_URL=http://api:8000/api/v1`, `AGRODIGITAL_SERVICE_TOKEN=change-me` e `AGRODIGITAL_INDICATOR_SOURCE_ID=44444444-4444-4444-8444-444444444444`.

- [ ] **Step 4: Rodar os testes e confirmar a passagem**

Run: `PYTHONPATH=pipelines python3 -m pytest pipelines/tests/test_compute_indicators.py -v`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add pipelines/dags/compute_indicators.py pipelines/requirements.txt .env.example pipelines/tests/test_compute_indicators.py
git commit -m "feat(pipelines): persiste indicadores calculados na API"
```

### Task 5: Fixtures determinísticas e seed do cenário simulado

**Files:**
- Modify: `pipelines/scripts/create_simulated_inputs.py`
- Create: `scripts/seed_pipeline_fixtures.py`
- Modify: `Makefile`
- Modify: `pipelines/tests/test_simulated_inputs.py`

**Interfaces:**
- Consumes: `area_hectares` e `perimeter_meters` de `agrodigital.services.geometry`; `shape` do Shapely; GeoJSON gerado pelo próprio `create_simulated_inputs`.
- Produces:
  - `create_simulated_inputs` passa a emitir `property_id="33333333-3333-4333-8333-333333333333"`, `source_id="44444444-4444-4444-8444-444444444444"`, `element_id` nos dois talhões `"66666666-6666-4666-8666-666666666661"` e `"66666666-6666-4666-8666-666666666662"`, e `observed_at="2026-01-01"` em todas as features.
  - `scripts/seed_pipeline_fixtures.py --inputs <pasta>` cria/atualiza `User`, `DataSource`, `Property` e `TerritoryElement` com os IDs lidos do GeoJSON, usando `DATABASE_URL` (com `db` substituído por `localhost`, como em `scripts/seed_showcase.py`).

- [ ] **Step 1: Escrever testes que falham**

Em `pipelines/tests/test_simulated_inputs.py`, adicionar `test_ids_are_deterministic_uuids`: lê `plots.geojson`, confirma que as duas features têm `property_id == "33333333-3333-4333-8333-333333333333"`, `source_id == "44444444-4444-4444-8444-444444444444"` e que `element_id` são os dois UUIDs acima; confirma que `property.geojson` traz o mesmo `source_id` e `observed_at == "2026-01-01"`.

- [ ] **Step 2: Rodar o teste e confirmar a falha**

Run: `PYTHONPATH=pipelines python3 -m pytest pipelines/tests/test_simulated_inputs.py -v`
Expected: FAIL com `KeyError: 'source_id'`.

- [ ] **Step 3: Implementar fixtures e seed**

Substituir os IDs textuais em `create_simulated_inputs.py` pelas constantes acima e incluir `source_id` nas properties de `property.geojson` e de cada talhão. Em `scripts/seed_pipeline_fixtures.py`, seguir o padrão de `scripts/seed_showcase.py` (sys.path para `apps/api/src`, `session.merge`, `Base.metadata.create_all`), ler os GeoJSON da pasta informada, criar usuário simulado com UUID fixo `77777777-7777-4777-8777-777777777777`, `DataSource` com `name="Simulado — pipeline Airflow"`, `source_type="simulado"`, `license="simulado"`, `metadata={"observed_at": "2026-01-01", "label": "simulado"}`, `Property` com `name="Propriedade simulada (pipeline)"`, `geometry_source="simulated"`, `validation_status="pending"`, área/perímetro via `area_hectares`/`perimeter_meters`, e elementos com `category="plot"`, `validation_status="pending"` e `attributes={"source": "simulado"}`. No `Makefile`, criar o alvo `seed-pipeline` que gera os insumos no worker com `$(COMPOSE) exec -T worker python /opt/airflow/pipelines/scripts/create_simulated_inputs.py --output /opt/airflow/data` (o host não tem rasterio), copia `property.geojson` e `plots.geojson` para `/tmp/agrodigital-smoke` com `$(COMPOSE) cp`, e roda `$(PYTHON) scripts/seed_pipeline_fixtures.py --inputs /tmp/agrodigital-smoke`; tornar `airflow-smoke` dependente dele e remover a geração duplicada.

- [ ] **Step 4: Rodar os testes e confirmar a passagem**

Run no host: `PYTHONPATH=apps/api/src:pipelines python3 -m pytest pipelines/tests/test_simulated_inputs.py -v` (5 skipped sem rasterio).
Run no worker: `docker compose -f infra/docker-compose.yml exec -T -w /opt/airflow worker python -m unittest discover -s pipelines/tests -p 'test_simulated_inputs.py' -v` (o worker não tem pytest, mas tem unittest e rasterio).
Expected: 5 passed no worker.

- [ ] **Step 5: Commit**

```bash
git add pipelines/scripts/create_simulated_inputs.py scripts/seed_pipeline_fixtures.py Makefile pipelines/tests/test_simulated_inputs.py
git commit -m "feat(pipelines): semeia cenario simulado com UUIDs estaveis"
```

### Task 6: Documentação, plano e fechamento da issue

**Files:**
- Modify: `docs/superpowers/specs/2026-12-18-agd-012-indicadores-rastreaveis-design.md` (status e decisão do schema interno)
- Modify: `docs/data/dicionario-indicadores.md`
- Modify: `docs/operations/airflow-local.md`
- Modify: `docs/operations/configuracao.md`
- Modify: `docs/architecture/api.md`
- Modify: `docs/README.md`
- Modify: `docs/superpowers/plans/2026-12-18-agd-012-indicadores-rastreaveis.md` (checklist de execução)

**Interfaces:**
- Consumes: resultados das Tasks 1 a 5.
- Produces: documentação alinhada e checklist preenchido.

- [ ] **Step 1: Atualizar os documentos**

Registrar: novo endpoint interno e token; `validation_status="pending"` para indicadores automáticos; idempotência por chave natural; variáveis `AGRODIGITAL_API_URL`, `AGRODIGITAL_SERVICE_TOKEN`, `AGRODIGITAL_INDICATOR_SOURCE_ID`; alvo `make seed-pipeline`; que o smoke com dados simulados continua sendo demonstração, não validação científica; que NDVI/NDWI seguem como observação.

- [ ] **Step 2: Rodar as verificações obrigatórias**

Run: `make lint && make typecheck && make test && docker compose --env-file .env -f infra/docker-compose.yml config -q`
Expected: zero erros; registrar avisos pré-existentes (chunk do bundle, variáveis Airflow no Compose, depreciação `opentelemetry._logs`).

- [ ] **Step 3: Revisar o diff e o board**

Run: `git diff --check && git status --short && gh project item-list 13 --owner @me --format json --limit 100 | jq -r '.items[] | select(.content.number == 12) | .status'`
Expected: `diff --check` sem saída; status do cartão é `Revisão` (ou `Em Andamento` se o PR ainda não foi aberto).

- [ ] **Step 4: Commit**

```bash
git add docs/
git commit -m "docs(agd-012): documenta indicadores rastreaveis"
```
