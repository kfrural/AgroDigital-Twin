# Operação local do Airflow

Este guia descreve como subir, autenticar, executar e verificar o Airflow local do AgroDigital Twin. Ele cobre as DAGs `ingest_sentinel`, `update_climate` e `compute_indicators` e o uso de insumos simulados.

## Pré-requisitos

- Docker com Compose.
- Arquivo `.env` criado a partir de `.env.example`, com valores locais e placeholders. Nunca versionar senhas reais.
- Porta definida por `AIRFLOW_PORT`, por padrão `8082`.

## Subida e login

```bash
make dev-up
curl -fsS http://localhost:8082/health
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' http://localhost:8082/home
```

O serviço `airflow-init` aplica migrações e cria o usuário administrador somente quando ele não existe. O login é feito em `http://localhost:8082` com `AIRFLOW_ADMIN_USERNAME` e `AIRFLOW_ADMIN_PASSWORD` do `.env`. A rota `/home` deve redirecionar para `/login` quando a requisição não tiver sessão.

`Decisão adotada para AGD-052: manter o usuário administrador existente entre restarts para preservar sessões.` Alterar `AIRFLOW_ADMIN_PASSWORD` no `.env` não altera a senha de um usuário já criado. A rotação deve ser uma operação manual e explícita pela CLI `airflow users reset-password`, verificando a sintaxe com `airflow users reset-password --help` na versão instalada; essa operação encerra as sessões ativas e por isso não é automática.

Para preservar sessões, mantêm-se também o valor de `AIRFLOW__WEBSERVER__SECRET_KEY` e o volume do metadata database. Recriar esse volume ou alterar a chave secreta invalida os cookies, independentemente do usuário administrador.

Para desligar e subir novamente:

```bash
make dev-down
make dev-up
```

## DAGs locais

| DAG | Agenda | Tarefas | Insumo principal | Saída principal |
|---|---|---|---|---|
| `ingest_sentinel` | a cada 5 dias | `ingest_sentinel_scene` → `clip_by_property` → `validate_clipped_scene` | `SENTINEL_STAC_PATH` e `PROPERTY_GEOJSON_PATH` | `CLIPPED_RASTER_PATH` |
| `update_climate` | diária | `normalize_climate_source` → `compute_climate_indicators` | `INMET_PATH` ou `NASA_POWER_PATH`, conforme `CLIMATE_SOURCE` | `CLIMATE_OUTPUT_PATH` e `climate_indicators.parquet` |
| `compute_indicators` | a cada 5 dias | `compute_plot_indices` → `validate_indicators` → `persist_indicators` | bandas B03/B04/B08, `RASTER_CLOUD_PATH` e `PLOTS_PATH` | `INDICATORS_OUTPUT` e indicadores na API |

`ingest_sentinel` lê o catálogo, publica o payload via XCom, recorta o raster pela geometria da propriedade e valida os metadados do raster recortado. `update_climate` normaliza colunas de INMET ou NASA POWER e calcula dias secos consecutivos e chuva acumulada em 7 dias. `compute_indicators` calcula NDVI e NDWI por talhão com máscara de nuvem e grava `property_id`, `element_id`, `code`, `value`, `unit`, `method`, `source` e `observed_at`. A task `persist_indicators` envia esses registros a `POST /api/v1/internal/indicators` quando `AGRODIGITAL_API_URL`, `AGRODIGITAL_SERVICE_TOKEN` e `AGRODIGITAL_INDICATOR_SOURCE_ID` estão definidos; sem eles a task devolve `skipped`.

NDVI, NDWI e indicadores climáticos são observações. Não representam diagnóstico, produtividade, rutina sanitária nem regularização ambiental.

## Insumos simulados

```bash
make airflow-smoke
```

O alvo `airflow-smoke` depende de `make seed-pipeline`: gera insumos simulados no volume `airflow_data` em `/opt/airflow/data`, copia `property.geojson` e `plots.geojson` para `/tmp/agrodigital-smoke` no host e semeia no banco aplicacional a propriedade, os talhões e a fonte com os UUIDs determinísticos. Depois executa as três DAGs em sequência com `airflow dags test` e `AIRFLOW_LOGICAL_DATE` padrão `2026-01-01`.

UUIDs fixos do cenário: propriedade `33333333-3333-4333-8333-333333333333`, fonte `44444444-4444-4444-8444-444444444444`, talhões `66666666-6666-4666-8666-666666666661` e `...662`, usuário simulado `77777777-7777-4777-8777-777777777777`. O seed é idempotente e usa `session.merge`; não introduz dados reais de produtores.

| Caminho no container | Conteúdo |
|---|---|
| `sentinel/catalog.json` | catálogo com `source` igual a `simulado` |
| `property.geojson` | polígono EPSG:4326 com `source` simulado |
| `sentinel/B04.tif` | banda vermelha de origem simulada |
| `sentinel/property_B04.tif`, `sentinel/property_B08.tif`, `sentinel/property_B03.tif` | bandas recortadas para a propriedade |
| `sentinel/cloud_mask.tif` | máscara de nuvem simulada |
| `plots.geojson` | talhões com `property_id`, `source_id`, `element_id`, `observed_at` e origem simulada |
| `climate/inmet.csv` | série climática simulada com colunas INMET |

`NASA_POWER_PATH` permanece configurado para a fonte alternativa, mas o gerador simulado atual cria apenas o CSV INMET; use `CLIMATE_SOURCE=INMET` para o smoke local.

A data lógica pode ser sobrescrita:

```bash
AIRFLOW_LOGICAL_DATE=2026-02-01 make airflow-smoke
```

## Verificação das DAGs

```bash
docker compose --env-file .env -f infra/docker-compose.yml exec -T worker airflow dags list
docker compose --env-file .env -f infra/docker-compose.yml exec -T worker airflow dags list-import-errors
```

Esperado:

- `airflow dags list` mostra `ingest_sentinel`, `update_climate` e `compute_indicators`.
- `airflow dags list-import-errors` não apresenta erros de importação.
- `make airflow-smoke` termina com `state=success` nas três execuções, incluindo `persist_indicators`.
- `sentinel/catalog.json`, `property.geojson`, `plots.geojson` e os rasters permanecem rotulados como simulados.
- Os Parquet de saída ficam no volume `airflow_data`; os indicadores persistidos aparecem na API com `validation_status="pending"` e método prefixado por `[simulado]`.
- Uma segunda execução atualiza os mesmos indicadores sem criar duplicatas.

O smoke usa apenas dados simulados e valida o encadeamento técnico das DAGs; não substitui validação científica nem uso de dados reais de produtores. NDVI e NDWI são observações, não diagnóstico nem medição de produtividade.
