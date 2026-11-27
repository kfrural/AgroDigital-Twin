# Camada 1 — Fundação Verificável Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fechar a base verificável do MVP com PostGIS real, testes de integração geoespacial, serviço de território com dados simulados rastreáveis e um guia único de verificação por camada.

**Architecture:** A API continua com FastAPI + SQLAlchemy/GeoAlchemy2; regras de território ficam em serviços puros, com fixtures simuladas identificadas como tal. Testes unitários permanecem sem banco; testes `integration` usam PostGIS real via Compose e são marcados para execução explícita. O GitHub Project é atualizado junto com cada entrega.

**Tech Stack:** Python 3.10+, FastAPI, SQLAlchemy 2, GeoAlchemy2, PostgreSQL 16 + PostGIS 3.4, pytest, Shapely, GitHub CLI, Docker Compose.

**Spec:** `docs/superpowers/specs/2026-11-27-agrodigital-twin-mvp-design.md`

## Global Constraints

- Geometrias são armazenadas em SRID 4326; área e perímetro são calculados em UTM antes de virar hectares.
- Dados simulados devem estar identificados como simulados.
- Classificação fiscal é informativa; nunca afirmar enquadramento legal, diagnóstico ou regularização ambiental.
- Sem credenciais reais no repositório; apenas placeholders em `.env.example`.
- Sem comentários no código, a menos que o usuário peça.
- Toda nova issue entra primeiro em `docs/project/issues.csv` e depois no board.
- Antes de iniciar uma issue, mover o cartão para `Em Andamento`; após commit direto autorizado em `developer` com verificações passando, mover para `Concluído`.

## Review Focus

- PostGIS indisponível: o teste de integração deve falhar com mensagem clara, nunca passar silenciosamente.
- Geometria em SRID errado: o teste deve exigir `ST_SRID = 4326`.
- Área em graus instead of hectares: o teste deve comparar `area_ha` com valor UTM conhecido.
- Município fora do polígono: o serviço deve retornar `None`, nunca o primeiro feature da coleção.
- Dados simulados sem rótulo: toda fixture e resposta de módulo fiscal deve conter `source` com `simulado`.

---

### Task 1: Registrar novas issues e sincronizar o board

**Files:**
- Modify: `docs/project/issues.csv`
- Modify: `docs/project/kanban.md`
- Test: `scripts/setup-github-project.sh`

**Interfaces:**
- Consumes: formato CSV `id,titulo,corpo,labels,area,prioridade,fase`.
- Produces: issues `AGD-037` a `AGD-042` no Project #13 com `Prioridade`, `Área`, `Fase` e `Status`.

- [ ] **Step 1: Mover para `Em Andamento` os cartões das issues desta camada**

Run: `gh project item-edit 13 --owner @me --url <url> --field Status --value "Em Andamento"` para `AGD-001`, `AGD-002`, `AGD-007`, `AGD-008`, `AGD-009`, `AGD-033`.

Expected: seis comandos sem erro.

- [ ] **Step 2: Acrescentar linhas ao CSV**

Inserir `AGD-037` a `AGD-042` com títulos: validar PostGIS real; criar fixtures geoespaciais simulados; documentar guia de verificação por camada; testar integração PostGIS de propriedades; integrar malha municipal IBGE oficial; integrar tabela oficial de módulos fiscais INCRA. Marcar `AGD-041` e `AGD-042` com fase `V2` e prioridade `Média`.

Expected: `wc -l docs/project/issues.csv` retorna `43`.

- [ ] **Step 3: Sincronizar Project**

Run: `export PATH="/home/kfrural/.local/bin:$PATH"; bash scripts/setup-github-project.sh`

Expected: `Issues sem item no projeto: 0` e nenhum aviso.

- [ ] **Step 4: Verificar preservação de status**

Run: `gh project item-list 13 --owner @me --limit 100 --format json | jq '[.items[].status] | group_by(.) | map({status: .[0], count: length})'`

Expected: total `42`; `AGD-031`, `AGD-032`, `AGD-034` permanecem `Concluído`.

- [ ] **Step 5: Commit**

```bash
git add docs/project/issues.csv docs/project/kanban.md
git commit -m "chore(project): adicionar issues da camada de fundacao"
```

---

### Task 2: Teste de integração com PostGIS real

**Files:**
- Create: `apps/api/tests/integration/__init__.py`
- Create: `apps/api/tests/integration/conftest.py`
- Create: `apps/api/tests/integration/test_postgis.py`
- Modify: `apps/api/pyproject.toml`

**Interfaces:**
- Consumes: `agrodigital.db.Base`, `agrodigital.db.SessionLocal`, variável `DATABASE_URL`.
- Produces: fixture `db_session` e marker `integration` para as próximas tasks.

- [ ] **Step 1: Escrever testes que ainda não passam**

```python
def test_postgis_version_is_at_least_three(db_session):
    version = db_session.scalar(text("select postgis_version()"))
    assert int(version.split(".")[0]) >= 3


def test_property_geometry_is_srid_4326_and_area_positive(db_session):
    geometry = from_shape(box(-43.9, -19.9, -43.8, -19.8), srid=4326)
    property_ = Property(
        owner_id=uuid4(),
        name="Propriedade simulada",
        geometry=geometry,
        area_ha=Decimal("100"),
        perimeter_m=Decimal("4000"),
    )
    db_session.add(property_)
    db_session.commit()
    srid, area = db_session.execute(
        text("select ST_SRID(geometry), ST_Area(geometry::geography) from properties where id = :id"),
        {"id": property_.id},
    ).one()
    assert srid == 4326
    assert area > 0
    assert property_.area_ha == pytest.approx(
        Decimal(str(area_hectares(box(-43.9, -19.9, -43.8, -19.8)))),
        rel=Decimal("0.01"),
    )
```

- [ ] **Step 2: Rodar e confirmar falha por fixture/marker ausente**

Run: `PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests/integration -m integration -q`

Expected: FAIL com `fixture 'db_session' not found`.

- [ ] **Step 3: Implementar fixture e marker**

Em `apps/api/pyproject.toml`, registrar `markers = ["integration: requer PostGIS real"]`. Em `conftest.py`, criar fixture `db_session` que usa `DATABASE_URL` com override de host `localhost`, executa `Base.metadata.create_all`, yield `Session` e executa `Base.metadata.drop_all` no teardown. Aplicar `pytestmark = pytest.mark.integration` no módulo de teste.

- [ ] **Step 4: Subir banco e rodar teste**

Run: `docker compose -f infra/docker-compose.yml up -d db && DATABASE_URL=postgresql+psycopg://agrodigital:change-me@localhost:5432/agrodigital PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests/integration -m integration -q`

Expected: `2 passed`.

- [ ] **Step 5: Commit**

```bash
git add apps/api/tests/integration apps/api/pyproject.toml
git commit -m "test(api): validar PostGIS real e SRID 4326" -m "Refs: AGD-037, AGD-040"
```

---

### Task 3: Serviço de território com dados simulados

**Files:**
- Create: `apps/api/src/agrodigital/services/territory.py`
- Create: `apps/api/src/agrodigital/data/fiscal_modules.json`
- Create: `apps/api/tests/fixtures/municipalities_mg.geojson`
- Create: `apps/api/tests/test_territory.py`

**Interfaces:**
- Consumes: GeoJSON mapping, sequência de registros de módulo fiscal.
- Produces: `identify_municipality(geometry: Mapping[str, Any], municipalities: Mapping[str, Any]) -> dict[str, str] | None` e `resolve_fiscal_module(municipality: str, records: Sequence[Mapping[str, Any]]) -> dict[str, Any] | None`.

- [ ] **Step 1: Escrever testes**

```python
def test_identify_municipality_returns_containing_feature(square_wgs84, municipalities_mg):
    result = identify_municipality(mapping(square_wgs84), municipalities_mg)
    assert result == {"name": "Santa Barbara", "state": "MG", "source": "simulado"}


def test_identify_municipality_returns_none_outside_collection(far_away_wgs84, municipalities_mg):
    assert identify_municipality(mapping(far_away_wgs84), municipalities_mg) is None


def test_resolve_fiscal_module_returns_traceable_simulated_value(fiscal_modules):
    result = resolve_fiscal_module("Santa Barbara", fiscal_modules)
    assert result["module_ha"] == 10.0
    assert result["source"] == "simulado"
    assert result["simulated"] is True
```

- [ ] **Step 2: Rodar e confirmar falha por módulo ausente**

Run: `PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests/test_territory.py -q`

Expected: FAIL com `ModuleNotFoundError: agrodigital.services.territory`.

- [ ] **Step 3: Criar fixtures e implementar serviços**

`municipalities_mg.geojson` contém dois polígonos: `Santa Barbara` envolvendo `box(0, 0, 0.02, 0.02)` e `Outro Municipio` envolvendo `box(0.03, 0, 0.05, 0.02)`. `fiscal_modules.json` contém `{"municipality": "Santa Barbara", "module_ha": 10.0, "source": "simulado", "observed_at": "2026-11-27", "simulated": true}`. `identify_municipality` usa `shapely.geometry.shape(...).intersects(...)` e retorna `None` quando nenhum feature contém o polígono.

- [ ] **Step 4: Rodar teste**

Run: `PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests/test_territory.py -q`

Expected: `3 passed`.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/agrodigital/services/territory.py apps/api/src/agrodigital/data/fiscal_modules.json apps/api/tests/fixtures/municipalities_mg.geojson apps/api/tests/test_territory.py
git commit -m "feat(api): identificar municipio e modulo fiscal simulado" -m "Refs: AGD-008, AGD-009, AGD-038"
```

---

### Task 4: Conectar território ao cadastro de propriedade

**Files:**
- Modify: `apps/api/src/agrodigital/routers/properties.py`
- Create: `apps/api/tests/integration/test_property_territory.py`

**Interfaces:**
- Consumes: `identify_municipality`, `resolve_fiscal_module`, fixture `db_session`.
- Produces: `POST /api/v1/properties` preenche `municipality`, `state` e `fiscal_module_ha` quando há dados disponíveis.

- [ ] **Step 1: Escrever teste de integração**

```python
def test_create_property_fills_municipality_and_fiscal_module(db_session, monkeypatch):
    monkeypatch.setattr("agrodigital.routers.properties.reference_municipalities", load_municipalities_fixture)
    monkeypatch.setattr("agrodigital.routers.properties.reference_fiscal_modules", load_fiscal_modules)
    client = TestClient(app)
    client.app.dependency_overrides[get_db] = lambda: db_session
    response = client.post("/api/v1/properties", json=property_payload(box(0, 0, 0.01, 0.01)))
    assert response.status_code == 201
    assert response.json()["municipality"] == "Santa Barbara"
    assert response.json()["fiscal_module_ha"] == 10.0
```

- [ ] **Step 2: Rodar e confirmar falha**

Run: `DATABASE_URL=... PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests/integration/test_property_territory.py -q`

Expected: FAIL com `AssertionError` no município.

- [ ] **Step 3: Implementar no router**

Carregar `reference_municipalities` e `reference_fiscal_modules` como funções injetáveis no módulo do router; em `create_property`, chamar `identify_municipality` e `resolve_fiscal_module` quando o payload não trouxer `municipality`/`state` ou `fiscal_module_ha`. Preservar valores explícitos do payload.

- [ ] **Step 4: Rodar teste e suíte completa**

Run: `DATABASE_URL=... PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests -q`

Expected: todos passam, incluindo os 2 testes de PostGIS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/agrodigital/routers/properties.py apps/api/tests/integration/test_property_territory.py
git commit -m "feat(api): preencher territorio no cadastro da propriedade" -m "Refs: AGD-008, AGD-009"
```

---

### Task 5: Guia de verificação por camada

**Files:**
- Create: `docs/quality/guia-verificacao.md`
- Modify: `docs/README.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: comandos já usados por `Makefile`, `package.json`, Compose e `scripts/setup-github-project.sh`.
- Produces: comandos e evidências esperadas para backend, PostGIS/GIS, Airflow, frontend, docs e board.

- [ ] **Step 1: Escrever guia**

Incluir seções: Backend (`make lint`, `make typecheck`, `make test`), PostGIS/GIS (`docker compose up -d db`, `pytest -m integration`, seed simulado), Airflow (`docker compose up -d worker`, DAGs `ingest_sentinel`, `update_climate`, `compute_indicators`, verificação em `airflow dags list`), Frontend (`npm --prefix apps/web run lint/typecheck/test/build`), Docs (checagem de links relativos), Board (`gh project item-list 13 --owner @me`). Cada comando deve trazer a evidência esperada.

- [ ] **Step 2: Verificar links**

Run: script Python de checagem relativa usado no CI.

Expected: `avisos=0`.

- [ ] **Step 3: Commit**

```bash
git add docs/quality/guia-verificacao.md docs/README.md README.md
git commit -m "docs(quality): documentar verificacao por camada" -m "Refs: AGD-039"
```
