# Testagem local do Airflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Expor a UI do Airflow e permitir executar as três DAGs localmente com insumos simulados.

**Architecture:** O Compose ganha um serviço `airflow-webserver` separado do scheduler, usando a mesma imagem e o banco `agrodigital_airflow`. Um script versionado gera GeoTIFFs, GeoJSONs e CSVs pequenos no volume `airflow_data`, e um alvo do Makefile executa `airflow dags test` nas três DAGs.

**Tech Stack:** Docker Compose, Airflow 2.11.2, Python 3.12 no worker, rasterio, GeoPandas, pandas.

**Spec:** `docs/superpowers/specs/2026-11-28-airflow-testagem-local-design.md`

## Global Constraints

- Airflow fixado em `>=2.9,<3`; versão observada `2.11.2`.
- API exige `sqlalchemy>=2.0`; Airflow exige `sqlalchemy<2.0`; usar venvs separadas localmente.
- Geometrias em SRID 4326.
- Rasters com CRS `EPSG:4326`, mesma shape e mesmo transform.
- Dados simulados precisam estar identificados como simulados.
- NDVI, NDWI e clima são indicadores de observação, não diagnóstico ou laudo.
- Uma issue, uma branch, um propósito.
- Commits no imperativo em português com rodapé `Refs: AGD-###`.
- Antes de trabalho em issue, mover o card para `Em Andamento`.
- Nenhum segredo real ou dado de produtor no repositório.

## Review Focus

- Porta `8082` sem webserver: `curl http://localhost:8082/health` precisa responder `200`.
- Colisão de porta entre worker e webserver: worker não deve publicar porta.
- Metadados do Airflow: devem permanecer em `agrodigital_airflow`, separados de `agrodigital`.
- Rasters incompatíveis: B04, B08, B03 e máscara precisam ter mesma shape e transform.
- Plots fora do raster: geometrias de `plots.geojson` precisam estar dentro da extensão dos rasters.
- CSV climático com formato errado: INMET precisa de separador `;` e coluna `data`.

---

### Task 1: Expor webserver do Airflow

**Files:**
- Modify: `infra/docker-compose.yml:66-94`
- Modify: `.env.example:17-25`
- Modify: `docs/operations/execucao-e-testes.md`
- Modify: `docs/operations/instalacao.md`
- Modify: `docs/quality/guia-verificacao.md`

**Interfaces:**
- Consumes: configuração existente `AIRFLOW__DATABASE__SQL_ALCHEMY_CONN` e build `infra/worker/Dockerfile`.
- Produces: serviço `airflow-webserver` com healthcheck HTTP na porta `${AIRFLOW_PORT:-8082}`.

- [x] **Step 1: Mover card e criar branch**

Run: `gh project item-edit 13 --owner @me --url https://github.com/kfrural/AgroDigital-Twin/issues/45 --field Status --value "Em Andamento"` e `git switch -c feature/AGD-045-webserver-airflow`.

Expected: card em `Em Andamento` e branch criada a partir de `developer`.

- [x] **Step 2: Adicionar serviço no Compose**

Em `infra/docker-compose.yml`, remover `ports` do `worker` e adicionar `airflow-webserver` com mesmo build, `env_file`, environment Airflow, volumes `../pipelines:/opt/airflow/pipelines` e `airflow_data:/opt/airflow/data`, healthcheck via `python -c` em `http://127.0.0.1:8080/health` e porta `${AIRFLOW_PORT:-8082}:8080`. Adicionar `airflow-init` para executar `airflow db migrate` uma vez; `worker` e `airflow-webserver` dependem dele com `condition: service_completed_successfully`.

Expected: `docker compose --env-file .env -f infra/docker-compose.yml config -q` sem erro.

- [x] **Step 3: Atualizar documentação**

Ajustar textos que dizem que o worker publica UI; descrever `airflow-webserver`, healthcheck e a URL `http://localhost:8082`.

Expected: nenhuma referência a `/health/ready` ou a worker servindo UI.

- [x] **Step 4: Verificar serviço**

Run: `make dev-up`, `docker compose --env-file .env -f infra/docker-compose.yml ps` e `curl -fsS http://localhost:8082/health`.

Expected: `airflow-webserver` saudável e corpo da resposta sem erro HTTP.

- [x] **Step 5: Commit**

```bash
git add infra/docker-compose.yml .env.example docs/operations/execucao-e-testes.md docs/operations/instalacao.md docs/quality/guia-verificacao.md
git commit -m "feat(infra): adicionar webserver do airflow" -m "Refs: AGD-045"
```

### Task 2: Gerar insumos simulados

**Files:**
- Create: `pipelines/scripts/create_simulated_inputs.py`
- Modify: `docs/superpowers/specs/2026-11-28-airflow-testagem-local-design.md`

**Interfaces:**
- Consumes: `rasterio`, `numpy`, paths de `/opt/airflow/data` definidos em `.env`.
- Produces: `create_simulated_inputs(output: Path) -> dict[str, Path]` e(entrypoint CLI) `--output`.

- [x] **Step 1: Mover card e criar branch**

Run: `gh project item-edit 13 --owner @me --url https://github.com/kfrural/AgroDigital-Twin/issues/46 --field Status --value "Em Andamento"` e `git switch -c feature/AGD-046-fixtures-simuladas`.

Expected: card em `Em Andamento` e branch criada a partir de `developer`.

- [x] **Step 2: Implementar gerador**

Criar `create_simulated_inputs(output: Path) -> dict[str, Path]`. O gerador deve criar `sentinel/catalog.json`, `property.geojson`, `sentinel/B04.tif`, `sentinel/property_B04.tif`, `sentinel/property_B08.tif`, `sentinel/property_B03.tif`, `sentinel/cloud_mask.tif`, `plots.geojson`, `climate/inmet.csv`. Usar raster 20x20 com `from_origin(-44.0, -19.9, 0.005, 0.005)`, CRS `EPSG:4326`, polígono da propriedade dentro da extensão, dois plots com `property_id` e `element_id`, e nove ou mais linhas INMET com `;` e coluna `data`. Marcar origem como `simulado` em catalog, GeoJSON e tags dos rasters.

Expected: arquivos criados e determinísticos ao executar duas vezes.

- [x] **Step 3: Verificar contrato dos arquivos**

Run no worker:

```bash
docker compose --env-file .env -f infra/docker-compose.yml exec -T worker python /opt/airflow/pipelines/scripts/create_simulated_inputs.py --output /opt/airflow/data
docker compose --env-file .env -f infra/docker-compose.yml exec -T worker python -c "import json, pandas as pd, rasterio; from pathlib import Path; root=Path('/opt/airflow/data'); print(json.loads((root/'sentinel/catalog.json').read_text())['source']); print(pd.read_csv(root/'climate/inmet.csv', sep=';').shape); print([rasterio.open(root/'sentinel'/name).shape for name in ['property_B04.tif','property_B08.tif','property_B03.tif','cloud_mask.tif']])"
```

Expected: `simulado`, shape do CSV com pelo menos nove linhas, e quatro rasters com `(1, 20, 20)`.

- [x] **Step 4: Commit**

```bash
git add pipelines/scripts/create_simulated_inputs.py docs/superpowers/specs/2026-11-28-airflow-testagem-local-design.md
git commit -m "feat(pipelines): gerar insumos simulados para dags" -m "Refs: AGD-046"
```

### Task 3: Adicionar smoke das DAGs

**Files:**
- Modify: `Makefile`
- Modify: `docs/operations/execucao-e-testes.md`
- Modify: `docs/quality/guia-verificacao.md`
- Modify: `pipelines/README.md`

**Interfaces:**
- Consumes: `create_simulated_inputs(output: Path)` via script montado em `/opt/airflow/pipelines/scripts`.
- Produces: alvo `make airflow-smoke`.

- [x] **Step 1: Adicionar alvo no Makefile**

Definir `AIRFLOW_LOGICAL_DATE ?= 2026-01-01` e alvo `airflow-smoke` que execute o gerador no `worker` e, em sequência, `airflow dags test ingest_sentinel`, `update_climate` e `compute_indicators` com a data lógica configurável. Incluir `airflow-smoke` em `.PHONY`.

Expected: `make -n airflow-smoke` mostra quatro comandos Compose na ordem correta.

- [x] **Step 2: Documentar uso e limitação**

Descrever que o smoke usa dados simulados, grava saídas no volume `airflow_data`, não persiste no banco aplicacional e não substitui validação científica.

Expected: documentação sem promessa de diagnóstico ou produção.

- [x] **Step 3: Verificar smoke ponta a ponta**

Run: `make airflow-smoke`.

Expected: três execuções `airflow dags test` terminam com `State: success`.

- [x] **Step 4: Commit**

```bash
git add Makefile docs/operations/execucao-e-testes.md docs/quality/guia-verificacao.md pipelines/README.md
git commit -m "feat(pipelines): adicionar smoke local das dags" -m "Refs: AGD-046"
```

## Manutenção posterior (AGD-052)

- [x] **Step 5: Preservar sessões do Airflow local**

Substituir a recriação do usuário administrador no `airflow-init` por criação somente quando o usuário estiver ausente, com teste de regressão em `pipelines/tests/test_create_admin_user.py`.

Expected: restart do stack sem invalidar sessão ativa; rotação de senha permanece manual e explícita.

- [x] **Step 6: Documentar operação das DAGs**

Criar `docs/operations/airflow-local.md` com login, DAGs, insumos simulados, saídas e verificação de sessão; atualizar índices, guias e o design doc de login local.

Expected: guia navegável a partir de `docs/README.md`, `docs/operations/instalacao.md`, `docs/quality/guia-verificacao.md` e `pipelines/README.md`.
