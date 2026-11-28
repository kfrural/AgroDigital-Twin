# Design: testagem local do Airflow

## Intenção

Permitir que uma pessoa execute e teste o Airflow localmente sem depender de fontes externas ou de credenciais reais. Hoje o Compose publica a porta `8082`, mas o serviço `worker` roda apenas o scheduler; não há webserver. As três DAGs também exigem arquivos em `/opt/airflow/data` que não existem no volume inicial.

## Público e resultado esperado

Público: quem desenvolve ou revisa o MVP localmente.

Resultado esperado: `make dev-up` expõe a UI do Airflow em `http://localhost:8082`, as três DAGs aparecem sem erro de importação e um único comando prepara insumos simulados e executa as três DAGs em modo `dags test`.

## Objetivos

- Adicionar webserver Airflow ao Compose usando a mesma imagem do worker.
- Manter os metadados do Airflow no banco separado `agrodigital_airflow`.
- Gerar insumos pequenos e explicitamente simulados para `ingest_sentinel`, `update_climate` e `compute_indicators`.
- Documentar o fluxo de smoke e os caminhos gerados.
- Registrar commits por issue e mover os cards do GitHub Projects conforme `AGENTS.md`.

## Não objetivos

- Integrar Sentinel real, INMET real ou NASA POWER real.
- Persistir indicadores no banco aplicacional.
- Substituir os testes unitários existentes por testes end-to-end.
- Introduzir Spark, Sedona ou modelos de IA.
- Versionar credenciais reais ou dados de produtores.

## Restrições

- Geometrias em SRID 4326 e rasters georreferenciados com CRS coerente.
- Dados simulados precisam estar identificados como simulados.
- NDVI, NDWI e clima são indicadores de observação, sem laudo ou diagnóstico.
- Uma issue, uma branch, um propósito; commits no imperativo com `Refs: AGD-###`.
- Antes de cada trabalho, o card correspondente deve estar em `Em Andamento`.

## Abordagens consideradas

1. **Somente CLI no worker:** manter a porta `8082` sem webserver e documentar `airflow dags test`. É mais simples, mas contradiz a documentação atual e não permite testar a UI.
2. **Webserver dedicado no Compose + fixtures geradas por script:** adiciona um serviço para UI e um gerador reproducibility dos insumos. Mantém uma única imagem Airflow, preserva o banco separado e permite smoke determinístico. É a abordagem escolhida.
3. **Baixar dados reais de Sentinel e clima:** daria maior realismo, mas exige fontes externas, licenças, rede e credenciais; fica fora do escopo atual.

## Decisões

Decisão adotada para este scaffold: publicar a UI do Airflow em um serviço `airflow-webserver` separado do `worker`. Motivo: o worker deve continuar responsável pelo scheduler; um serviço dedicado torna o healthcheck da UI confiável e evita expor uma porta que não serve HTTP.

Decisão adotada para este scaffold: gerar insumos simulados com um script Python versionado em vez de versionar GeoTIFFs binários. Motivo: o script é pequeno, determinístico, fácil de revisar e permite registrar a origem simulada nos metadados.

Decisão adotada para este scaffold: usar `airflow dags test` para o smoke, não disparar execuções agendadas. Motivo: `dags test` valida o fluxo ponta a ponta no mesmo processo, sem depender do scheduler e sem poluir o histórico de execuções.

Decisão adotada para este scaffold: gerar rasters com uma banda, 20 linhas e 20 colunas em `EPSG:4326`, com transformação `from_origin(-44.0, -19.9, 0.005, 0.005)`. Motivo: o formato é suficiente para exercitar recorte, NDVI e NDWI sem versionar binários grandes.

## Desenho da mudança

- `infra/docker-compose.yml`: novo serviço `airflow-webserver` com o mesmo build do worker, volumes de pipelines e dados, healthcheck HTTP e porta `${AIRFLOW_PORT:-8082}:8080`; remover a publicação de porta do worker.
- `infra/docker-compose.yml`: serviço `airflow-init` aplica `airflow db migrate` uma vez, e `worker` e `airflow-webserver` iniciam somente após `service_completed_successfully`. Motivo: duas migrações concorrentes no mesmo banco poderiam falhar em uma subida limpa.
- `pipelines/scripts/create_simulated_inputs.py`: cria `catalog.json`, `property.geojson`, rasters B04/B08/B03 e máscara de nuvem, `plots.geojson`, CSV INMET e diretórios sob `/opt/airflow/data`. Todos os campos de origem indicam `simulado`.
- `Makefile`: alvo `airflow-smoke` para gerar insumos e executar `airflow dags test` nas três DAGs com uma data lógica fixa.
- Documentação: guia de execução e testes passa a descrever UI, fixtures, smoke e limitações.
- Issues: `AGD-045` cobre UI Compose; `AGD-046` cobre fixtures e smoke.

## Verificação

- `docker compose --env-file .env -f infra/docker-compose.yml config -q`.
- `make dev-up` com todos os serviços saudáveis, incluindo `airflow-webserver`.
- `curl -fsS http://localhost:8082/health`.
- `make airflow-smoke` com as três DAGs concluídas sem erro.
- Verificações padrão de lint, typecheck, testes, frontend, links e `git diff --check`.
