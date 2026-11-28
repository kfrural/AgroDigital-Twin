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
- Área em graus em vez de hectares: o teste deve comparar `area_ha` com valor UTM conhecido.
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

- [x] **Step 1: Mover para `Em Andamento` os cartões das issues desta camada**

Run: `gh project item-edit 13 --owner @me --url <url> --field Status --value "Em Andamento"` para `AGD-001`, `AGD-002`, `AGD-007`, `AGD-008`, `AGD-009`, `AGD-033`.

Expected: seis comandos sem erro.

- [x] **Step 2: Acrescentar linhas ao CSV**

Acrescentar exatamente estas linhas ao final de `docs/project/issues.csv` (sem vírgulas dentro do corpo):

```csv
AGD-037,Validar PostGIS real,Executar SELECT postgis_version() no banco de desenvolvimento. Critério de aceite: versão 3 ou superior confirmada por teste de integração.,area:backend;area:geo;fase:mvp;prioridade:alta;tipo:tarefa,Backend,Alta,MVP
AGD-038,Criar fixtures geoespaciais simulados,Fornecer geometrias e referências de município e módulo fiscal identificadas como simuladas. Critério de aceite: origem e data presentes na resposta.,area:geo;area:dados;fase:mvp;prioridade:alta;tipo:tarefa,Geo,Alta,MVP
AGD-039,Documentar guia de verificação por camada,Registrar comandos e evidências esperadas para backend GIS Airflow frontend docs e board. Critério de aceite: links relativos válidos.,area:docs;fase:mvp;prioridade:alta;tipo:tarefa,Docs,Alta,MVP
AGD-040,Testar integração PostGIS de propriedades,Persistir geometria SRID 4326 e conferir área em hectares calculada em UTM. Critério de aceite: testes de integração passam com banco real.,area:backend;area:geo;fase:mvp;prioridade:alta;tipo:tarefa,Backend,Alta,MVP
AGD-041,Integrar malha municipal IBGE oficial,Substituir fixture simulada por malha oficial do IBGE com origem e data. Critério de aceite: geometrias em SRID 4326 e licença registrada.,area:geo;area:dados;fase:v2;tipo:tarefa,Geo,Média,V2
AGD-042,Integrar tabela oficial de módulos fiscais INCRA,Substituir tabela simulada por fonte oficial do INCRA com data e validação. Critério de aceite: valores oficiais rastreáveis e uso informativo.,area:dados;fase:v2;tipo:tarefa,Dados,Média,V2
```

Expected: `wc -l docs/project/issues.csv` retorna `43`.

- [x] **Step 3: Sincronizar Project**

Run: `export PATH="/home/kfrural/.local/bin:$PATH"; bash scripts/setup-github-project.sh`

Expected: `Issues sem item no projeto: 0` e nenhum aviso.

- [x] **Step 4: Mover issues novas desta camada para `Pronto` ou `Em Andamento`**

Run: `gh project item-edit 13 --owner @me --url <url> --field Status --value "Em Andamento"` para `AGD-037`, `AGD-038` e `AGD-040`; mover `AGD-039` para `Pronto`. Manter `AGD-041` e `AGD-042` em `Backlog`.

Expected: comandos sem erro; `AGD-037`, `AGD-038` e `AGD-040` em `Em Andamento`; `AGD-039` em `Pronto`; `AGD-041` e `AGD-042` permanecem em `Backlog`.

- [x] **Step 5: Verificar preservação de status**

Run: `gh project item-list 13 --owner @me --limit 100 --format json | jq '[.items[].status] | group_by(.) | map({status: .[0], count: length})'`

Expected: total `42`; `AGD-031`, `AGD-032`, `AGD-034` permanecem `Concluído`.

- [x] **Step 6: Commit**

```bash
git add docs/project/issues.csv docs/project/kanban.md
git commit -m "chore(project): adicionar issues da camada de fundacao" -m "Refs: AGD-033, AGD-037, AGD-038, AGD-039, AGD-040, AGD-041, AGD-042"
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

- [x] **Step 1: Escrever testes que ainda não passam**

```python
from decimal import Decimal

import pytest
from geoalchemy2.shape import from_shape
from shapely.geometry import box
from sqlalchemy import text

from agrodigital.models import Property, User
from agrodigital.services.geometry import area_hectares, perimeter_meters

pytestmark = pytest.mark.integration


def test_postgis_version_is_at_least_three(db_session):
    version = db_session.scalar(text("select postgis_version()"))
    assert int(version.split(".")[0]) >= 3


def test_property_geometry_is_srid_4326_and_area_positive(db_session):
    owner = User(
        name="Produtor simulado",
        email="integracao-postgis@simulado.local",
        password_hash="simulado",
    )
    geometry = from_shape(box(-43.9, -19.9, -43.8, -19.8), srid=4326)
    property_ = Property(
        owner=owner,
        name="Propriedade simulada",
        geometry=geometry,
        area_ha=Decimal(str(area_hectares(box(-43.9, -19.9, -43.8, -19.8)))),
        perimeter_m=Decimal(str(perimeter_meters(box(-43.9, -19.9, -43.8, -19.8)))),
    )
    db_session.add(property_)
    db_session.commit()
    srid, area = db_session.execute(
        text(
            "select ST_SRID(geometry), ST_Area(geometry::geography) "
            "from properties where id = :id"
        ),
        {"id": property_.id},
    ).one()
    assert srid == 4326
    assert area > 0
    assert property_.area_ha == pytest.approx(
        Decimal(str(area)) / Decimal("10000"),
        rel=Decimal("0.01"),
    )
```

- [x] **Step 2: Rodar e confirmar falha por fixture/marker ausente**

Run: `PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests/integration -m integration -q`

Expected: FAIL com `fixture 'db_session' not found`.

- [x] **Step 3: Implementar fixture e marker**

Em `apps/api/pyproject.toml`, registrar `markers = ["integration: requer PostGIS real"]` e `addopts = "-m 'not integration'"` para que `make test` não exija banco; o `-m integration` da linha de comando substitui o filtro. Em `conftest.py`, criar fixture `db_session` que exige `DATABASE_URL` com driver PostgreSQL, cria um schema único `test_<uuid>`, configura `search_path` com esse schema e `public` para PostGIS, executa `Base.metadata.create_all`, entrega a `Session` e remove apenas esse schema no teardown. Aplicar `pytestmark = pytest.mark.integration` no módulo de teste; a ausência de PostGIS deve gerar erro de conexão, nunca skip.

- [x] **Step 4: Subir banco e rodar teste**

Run: `docker compose -f infra/docker-compose.yml up -d db && DATABASE_URL=postgresql+psycopg://agrodigital:change-me@localhost:5432/agrodigital PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests/integration -m integration -q`

Expected: `2 passed`.

- [x] **Step 5: Commit**

```bash
git add apps/api/tests/integration apps/api/pyproject.toml
git commit -m "test(api): validar PostGIS real e SRID 4326" -m "Refs: AGD-037, AGD-040"
```

---

### Task 3: Serviço de território com dados simulados

**Files:**
- Create: `apps/api/src/agrodigital/services/territory.py`
- Create: `apps/api/src/agrodigital/data/fiscal_modules.json`
- Create: `apps/api/src/agrodigital/data/municipalities_mg.geojson`
- Create: `apps/api/tests/test_territory.py`

**Interfaces:**
- Consumes: GeoJSON mapping, sequência de registros de módulo fiscal.
- Produces: `identify_municipality(geometry: Mapping[str, Any], municipalities: Mapping[str, Any]) -> dict[str, str] | None` e `resolve_fiscal_module(municipality: str, records: Sequence[Mapping[str, Any]]) -> dict[str, Any] | None`.

- [x] **Step 1: Escrever testes**

```python
import json
from pathlib import Path

import pytest
from shapely.geometry import box, mapping

from agrodigital.services.territory import identify_municipality, resolve_fiscal_module


@pytest.fixture
def far_away_wgs84():
    return box(1.0, 1.0, 1.01, 1.01)


@pytest.fixture
def municipalities_mg():
    path = Path(__file__).parents[1] / "src/agrodigital/data/municipalities_mg.geojson"
    return json.loads(path.read_text(encoding="utf-8"))


@pytest.fixture
def fiscal_modules():
    path = Path(__file__).parents[1] / "src/agrodigital/data/fiscal_modules.json"
    return json.loads(path.read_text(encoding="utf-8"))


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

- [x] **Step 2: Rodar e confirmar falha por módulo ausente**

Run: `PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests/test_territory.py -q`

Expected: FAIL com `ModuleNotFoundError: agrodigital.services.territory`.

- [x] **Step 3: Criar fixtures e implementar serviços**

`municipalities_mg.geojson` contém dois polígonos com `properties`: `Santa Barbara`/`MG`/`simulado` envolvendo `box(0, 0, 0.02, 0.02)` e `Outro Municipio`/`MG`/`simulado` envolvendo `box(0.03, 0, 0.05, 0.02)`, ambos com `observed_at`. `fiscal_modules.json` contém registros com `state`, incluindo homônimos `Santa Barbara` em MG e SP, identificados como simulados. `identify_municipality` prioriza o município que contém a geometria (`method="contains"`, `confidence=1.0`); se nenhum contiver, escolhe a maior área de interseção com desempate por nome (`method="largest_intersection"`, `confidence` igual à fração da área da geometria alvo, ou `None` sem área calculável), retornando `None` quando não há interseção.

- [x] **Step 4: Rodar teste**

Run: `PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests/test_territory.py -q`

Expected: `3 passed`.

- [x] **Step 5: Commit**

```bash
git add apps/api/src/agrodigital/services/territory.py apps/api/src/agrodigital/data/fiscal_modules.json apps/api/src/agrodigital/data/municipalities_mg.geojson apps/api/tests/test_territory.py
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

- [x] **Step 1: Escrever teste de integração**

```python
import json
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from shapely.geometry import box, mapping

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import User
from agrodigital.routers.auth import get_current_user

pytestmark = pytest.mark.integration


def load_municipalities_fixture():
    path = Path(__file__).parents[2] / "src/agrodigital/data/municipalities_mg.geojson"
    return json.loads(path.read_text(encoding="utf-8"))


def load_fiscal_modules():
    path = Path(__file__).parents[2] / "src/agrodigital/data/fiscal_modules.json"
    return json.loads(path.read_text(encoding="utf-8"))


def property_payload(geometry):
    return {
        "name": "Propriedade simulada",
        "geometry": mapping(geometry),
        "activities": ["pecuaria"],
    }


def test_create_property_fills_municipality_and_fiscal_module(db_session, monkeypatch):
    monkeypatch.setattr("agrodigital.routers.properties.reference_municipalities", load_municipalities_fixture)
    monkeypatch.setattr("agrodigital.routers.properties.reference_fiscal_modules", load_fiscal_modules)
    user = User(name="Produtor simulado", email="cadastro-territorio@simulado.local", password_hash="simulado")
    db_session.add(user)
    db_session.commit()
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_current_user] = lambda: user
    try:
        with TestClient(app) as client:
            response = client.post("/api/v1/properties", json=property_payload(box(0, 0, 0.01, 0.01)))
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 201
    assert response.json()["municipality"] == "Santa Barbara"
    assert response.json()["state"] == "MG"
    assert Decimal(str(response.json()["fiscal_module_ha"])) == Decimal("10.0")
```

- [x] **Step 2: Rodar e confirmar falha**

Run: `docker compose -f infra/docker-compose.yml up -d db && DATABASE_URL=postgresql+psycopg://agrodigital:change-me@localhost:5432/agrodigital PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests/integration/test_property_territory.py -m integration -q`

Expected: FAIL com `AttributeError` indicando que `agrodigital.routers.properties` não possui `reference_municipalities`.

- [x] **Step 3: Implementar no router**

Definir `reference_municipalities() -> Mapping[str, Any]` e `reference_fiscal_modules() -> list[Mapping[str, Any]]` no módulo do router, carregando `apps/api/src/agrodigital/data/municipalities_mg.geojson` e `apps/api/src/agrodigital/data/fiscal_modules.json` com `json.loads(Path(...).read_text())`; manter esses nomes como pontos de monkeypatch. Em `create_property`, chamar `identify_municipality(mapping(polygon), reference_municipalities())` quando `municipality`/`state` faltarem e `resolve_fiscal_module(municipality, reference_fiscal_modules(), state)` com o estado efetivo quando `fiscal_module_ha` faltar. Preservar valores explícitos do payload, sem gerar sugestão para eles; registrar cada valor inferido como `TerritoryElement` com categoria estável, origem, data, método, confiança quando aplicável e `validation_status="pending"`, expondo-os em `PropertyRead.inferences` no POST, GET e listagem. Preencher `size_class` com `classify_fiscal_module(area, fiscal_module_ha)` quando o módulo resolvido existir.

- [x] **Step 4: Rodar teste e suíte completa**

Run: `DATABASE_URL=postgresql+psycopg://agrodigital:change-me@localhost:5432/agrodigital PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests pipelines/tests -m "integration or not integration" -q`

Expected: `37 passed`, incluindo os 10 testes de integração.

- [x] **Step 5: Commit**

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

- [x] **Step 1: Mover `AGD-039` para `Em Andamento`**

Run: `gh project item-edit 13 --owner @me --url <url-da-issue> --field Status --value "Em Andamento"`

Expected: comando sem erro.

- [x] **Step 2: Escrever guia**

Incluir seções: Backend (`make lint`, `make typecheck`, `make test`), PostGIS/GIS (`docker compose up -d db`, `pytest -m integration`, seed simulado), Airflow (`docker compose up -d worker`, DAGs `ingest_sentinel`, `update_climate`, `compute_indicators`, verificação em `airflow dags list`), Frontend (`npm --prefix apps/web run lint/typecheck/test/build`), Docs (checagem de links relativos), Board (`gh project item-list 13 --owner @me`). Cada comando deve trazer a evidência esperada.

- [x] **Step 3: Verificar links**

Run:

```bash
python3 - <<'PY'
import re
import sys
from pathlib import Path

root = Path.cwd().resolve()
pattern = re.compile(r"\[[^\]]*\]\(([^)]+)\)")
avisos = []
erros = []
for arquivo in sorted(root.glob("docs/**/*.md")) + [root / "README.md"]:
    for destino in pattern.findall(arquivo.read_text(encoding="utf-8")):
        alvo = destino.split("#", 1)[0].strip()
        if not alvo or alvo.startswith(("http://", "https://", "mailto:")):
            continue
        resolvido = (arquivo.parent / alvo).resolve()
        try:
            resolvido.relative_to(root)
        except ValueError:
            erros.append(f"{arquivo.relative_to(root)}: link fora do repositorio: {alvo}")
            continue
        if not resolvido.exists():
            avisos.append(f"{arquivo.relative_to(root)}: alvo ausente: {alvo}")
for aviso in avisos:
    print(f"AVISO: {aviso}")
for erro in erros:
    print(f"ERRO: {erro}")
print(f"avisos={len(avisos)} erros={len(erros)}")
sys.exit(1 if erros else 0)
PY
```

Expected: `avisos=0 erros=0`.

- [x] **Step 4: Commit**

```bash
git add docs/quality/guia-verificacao.md docs/README.md README.md
git commit -m "docs(quality): documentar verificacao por camada" -m "Refs: AGD-039"
```

Nota de execução: `make dev-up` passou a carregar `.env` com `--env-file`; o Compose usa `bitnamilegacy/minio:latest`, portas locais configuráveis e banco de metadados do Airflow separado em `agrodigital_airflow`. `pipelines/requirements.txt` fixa `apache-airflow>=2.9,<3`; a verificação local registrou `airflow version` `2.11.2`, três DAGs listadas e nenhum erro de importação.
