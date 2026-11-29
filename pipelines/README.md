# Pipelines geoespaciais

Scaffold dos pipelines de ingestão, clima e indicadores do AgroDigital Twin.

## Estrutura

- `dags`: DAGs Airflow; nenhuma chamada de rede ocorre durante o import.
- `geo`: funções puras para índices espectrais, recorte, terreno e validação.
- `scripts`: gerador de insumos simulados para execução local.
- `tests`: testes sem banco e sem rede.

## Execução

```bash
make dev-up
```

O scheduler Airflow roda no serviço `worker`, lendo os DAGs de `pipelines/dags`.
A UI e a API do Airflow são servidas por `airflow-webserver` na porta definida por `AIRFLOW_PORT`.
As entradas e saídas são definidas por variáveis de ambiente em `.env`.

## Smoke local

```bash
make airflow-smoke
```

O comando gera rasters, geometrias e CSV climático simulados no volume `airflow_data` e executa `ingest_sentinel`, `update_climate` e `compute_indicators` com `airflow dags test`. O smoke usa apenas dados simulados, não substitui validação científica e não persiste resultados no banco aplicacional. O guia [Operação local do Airflow](../docs/operations/airflow-local.md) detalha login, insumos, saídas e verificação das DAGs.

## Verificação

```bash
make test
make lint
```
