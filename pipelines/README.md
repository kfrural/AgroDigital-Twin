# Pipelines geoespaciais

Scaffold dos pipelines de ingestão, clima e indicadores do AgroDigital Twin.

## Estrutura

- `dags`: DAGs Airflow; nenhuma chamada de rede ocorre durante o import.
- `geo`: funções puras para índices espectrais, recorte, terreno e validação.
- `tests`: testes sem banco e sem rede.

## Execução

```bash
make dev-up
```

O scheduler Airflow roda no serviço `worker`, lendo os DAGs de `pipelines/dags`.
As entradas e saídas são definidas por variáveis de ambiente em `.env`.

## Verificação

```bash
make test
make lint
```
