# Execução local e testes

Este guia ensina a preparar o ambiente local do AgroDigital Twin, executar a aplicação e verificar o que já foi implementado. Execute os comandos a partir da raiz do repositório, salvo indicação diferente.

Decisão adotada para este scaffold: manter duas venvs Python separadas. Motivo: a API usa `sqlalchemy>=2.0`, enquanto o Airflow 2.x fixado em `pipelines/requirements.txt` exige `sqlalchemy<2.0`. Instalar as duas árvores de dependências no mesmo ambiente gera conflito do resolvedor do `pip`.

- `.venv`: API, utilitários de desenvolvimento e testes.
- `.venv-airflow`: pipelines e CLI do Airflow.
- Docker Compose: forma canônica de executar a aplicação integrada, incluindo PostgreSQL/PostGIS, MinIO, API, worker, frontend e proxy.

## Pré-requisitos

- Docker Engine 24 ou superior.
- Docker Compose v2.
- Git.
- Python 3.10 ou superior para as venvs.
- Node.js e npm para instalar e verificar o frontend.
- Aproximadamente 8 GB de RAM para subir todos os serviços no mesmo host.

## Preparação inicial

Copie o exemplo de configuração e ajuste as portas se o host já tiver serviços nas portas padrão:

```bash
cp .env.example .env
```

Variáveis que costumam precisar de ajuste:

| Variável | Padrão de `.env.example` | Observação |
|---|---:|---|
| `POSTGRES_PORT` | `5432` | Porta do banco no host |
| `API_PORT` | `8000` | Porta da API no host |
| `WEB_PORT` | `8081` | Porta do frontend no host |
| `NGINX_HTTP_PORT` | `8080` | Porta do proxy no host |
| `AIRFLOW_PORT` | `8082` | Porta da UI do Airflow no host |

O `Makefile` carrega `.env` com `--env-file`, então os alvos Compose usam os valores definidos ali. Neste host de desenvolvimento, `5432` e `8000` estavam ocupadas por outros projetos; o `.env` local usa `POSTGRES_PORT=15432` e `API_PORT=18100`.

Não versionar `.env`. Os valores de `.env.example` são placeholders.

## Instalação das dependências

### API, ferramentas e testes

```bash
python3 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -e apps/api
```

O comando instala FastAPI, SQLAlchemy 2.x, GeoAlchemy2, Alembic, Ruff, Mypy e Pytest.

### Pipelines e Airflow

```bash
python3 -m venv .venv-airflow
.venv-airflow/bin/python -m pip install --upgrade pip
.venv-airflow/bin/python -m pip install -r pipelines/requirements.txt
```

O comando instala GeoPandas, Rasterio, Xarray, WhiteboxTools e Airflow `2.11.2` na faixa `>=2.9,<3`.

Não execute `pip install -e apps/api -r pipelines/requirements.txt` em uma única venv: a API exige SQLAlchemy 2.x e o Airflow 2.x exige SQLAlchemy 1.4.

### Frontend

```bash
npm ci --prefix apps/web
```

O `npm ci` pode emitir avisos de dependências depreciadas e vulnerabilidades reportadas pelo `npm audit`. Isso não invalida os comandos de lint, tipagem, teste e build verificados neste scaffold, mas deve ser acompanhado antes de atualizar dependências.

## Execução da aplicação

### Stack integrada com Docker Compose

```bash
make dev-up
make migrate
```

Serviços esperados:

| Serviço | Função |
|---|---|
| `db` | PostgreSQL 16 com PostGIS 3.4 |
| `api` | API FastAPI |
| `airflow-init` | Migração única do metadata database do Airflow e criação do usuário administrador |
| `worker` | Scheduler do Airflow com as DAGs de pipelines |
| `airflow-webserver` | UI e API do Airflow com healthcheck HTTP |
| `web` | Frontend React/Vite |
| `nginx` | Proxy local |
| `minio` | Armazenamento de objetos compatível com S3 |

Endereços padrão de `.env.example`:

| Serviço | Endereço |
|---|---|
| Proxy/nginx | `http://localhost:8080` |
| Frontend direto | `http://localhost:8081` |
| Frontend Vite (dev) | `http://localhost:3002` |
| API | `http://localhost:8000/api/v1` |
| Health da API | `http://localhost:8000/health` |
| Airflow | `http://localhost:8082` |
| Login do Airflow | Usuário em `AIRFLOW_ADMIN_USERNAME`; senha apenas em `.env` |
| Health do Airflow | `http://localhost:8082/health` |
| MinIO API | `http://localhost:9000` |
| MinIO Console | `http://localhost:9001` |
| PostgreSQL/PostGIS | `localhost:5432` |

Substitua as portas pelos valores definidos em `.env` quando houver override. Neste host: health da API em `http://localhost:18100/health` e banco em `localhost:15432`.

Comandos úteis:

```bash
docker compose --env-file .env -f infra/docker-compose.yml ps
curl -fsS http://localhost:8082/health
docker compose --env-file .env -f infra/docker-compose.yml logs -f api
docker compose --env-file .env -f infra/docker-compose.yml exec -T worker airflow dags list
make dev-down
```

O metadata database do Airflow fica em `agrodigital_airflow`, separado do banco aplicacional `agrodigital`. O script `infra/db/init/01-create-airflow-db.sql` cria esse banco na primeira inicialização do volume do Postgres.

A UI do Airflow exige login. O serviço `airflow-init` recria o usuário definido em `AIRFLOW_ADMIN_USERNAME` com a senha de `AIRFLOW_ADMIN_PASSWORD` em cada subida, aplicando mudanças do `.env` e invalidando sessões antigas. A senha real fica apenas no `.env` local; `.env.example` contém somente placeholder.

### API fora do Compose (opcional)

Use `.venv` para executar a API localmente enquanto o banco permanece no Compose. A variável `DATABASE_URL` precisa apontar para `localhost` e para a porta do host, pois o valor de `.env` usa o hostname interno `db`:

```bash
export DATABASE_URL="postgresql+psycopg://agrodigital:change-me@localhost:15432/agrodigital"
.venv/bin/python -m uvicorn agrodigital.main:app --reload --app-dir apps/api/src --port 8000
```

Ajuste a porta e as credenciais conforme `.env`.

### Airflow fora do Compose (opcional)

Use `.venv-airflow` para consultar o Airflow local. Defina `AIRFLOW_HOME` fora do repositório para não versionar arquivos gerados pela CLI:

```bash
export AIRFLOW_HOME=/tmp/agrodigital-airflow
export AIRFLOW__CORE__DAGS_FOLDER="$PWD/pipelines/dags"
export AIRFLOW__DATABASE__SQL_ALCHEMY_CONN="postgresql+psycopg2://agrodigital:change-me@localhost:15432/agrodigital_airflow"
.venv-airflow/bin/airflow dags list
```

Para um `AIRFLOW_HOME` novo, execute `.venv-airflow/bin/airflow db migrate` antes de listar DAGs. A verificação canônica continua sendo feita dentro do serviço `worker` do Compose.

## Testes e verificações

### Backend e pipelines

```bash
make lint PYTHON=.venv/bin/python
make typecheck PYTHON=.venv/bin/python
make test PYTHON=.venv/bin/python
```

Resultados esperados:

- `lint`: `All checks passed!`.
- `typecheck`: `Success: no issues found in 23 source files`.
- `test`: suíte padrão sem integração, com `27 passed, 10 deselected`.

Se o interpretador da venv não for informado, o `Makefile` usa `python3` do sistema, que não tem Ruff, Mypy nem as dependências instaladas. Nesse caso, os comandos falham com `No module named ruff` ou erro semelhante.

### Integração com PostGIS real

Os testes de integração exigem `DATABASE_URL` com driver PostgreSQL e não herdam automaticamente o valor interno do Compose:

```bash
export DATABASE_URL="postgresql+psycopg://agrodigital:change-me@localhost:15432/agrodigital"
PYTHONPATH=apps/api/src:pipelines .venv/bin/python -m pytest apps/api/tests pipelines/tests -m integration
PYTHONPATH=apps/api/src:pipelines .venv/bin/python -m pytest apps/api/tests pipelines/tests -m ""
```

Resultados esperados:

- somente integração: testes com PostGIS real aprovados;
- suíte completa: `37 passed`.

Cada teste de integração cria um schema exclusivo `test_<uuid>` e remove apenas esse schema no teardown. As tabelas compartilhadas em `public` não são apagadas.

### Airflow

```bash
make dev-up
docker compose --env-file .env -f infra/docker-compose.yml exec -T worker airflow version
docker compose --env-file .env -f infra/docker-compose.yml exec -T worker airflow dags list
docker compose --env-file .env -f infra/docker-compose.yml exec -T worker airflow dags list-import-errors
```

Resultados esperados:

- versão `2.11.2`;
- DAGs `ingest_sentinel`, `update_climate` e `compute_indicators` registradas;
- `airflow dags list-import-errors` retorna `No data found`.

Para gerar insumos simulados e executar as três DAGs em modo de teste:

```bash
make airflow-smoke
```

O alvo executa `pipelines/scripts/create_simulated_inputs.py` no serviço `worker` e, em seguida, `airflow dags test ingest_sentinel`, `update_climate` e `compute_indicators` com `AIRFLOW_LOGICAL_DATE=2026-01-01`. As saídas ficam no volume `airflow_data`, sob `/opt/airflow/data`, e os arquivos de origem indicam `simulado`. O smoke não persiste dados no banco aplicacional e não substitui validação científica. Para usar outra data lógica: `make airflow-smoke AIRFLOW_LOGICAL_DATE=2026-02-01`.

### Frontend

```bash
npm --prefix apps/web run lint
npm --prefix apps/web run typecheck
npm --prefix apps/web run test -- --run
npm --prefix apps/web run build
```

Resultados esperados:

- ESLint e `tsc --noEmit` sem erros;
- Vitest com testes aprovados;
- build concluído, com aviso de chunk maior que 500 kB. O aviso não invalida o build, mas deve ser acompanhado quando o bundle crescer.

A barra de localização consulta o Nominatim do OpenStreetMap diretamente do navegador, limitada ao Brasil. A consulta ocorre somente ao enviar o formulário, nunca por digitação automática, e respeita o intervalo mínimo de um segundo. `VITE_GEOCODER_URL` permite trocar o endpoint. A dependência externa é mockada nos testes; para usar a busca na aplicação é necessário acesso à rede. O resultado apenas centraliza o mapa e não altera o perímetro.

O controle de base `Ruas`/`Satélite` mantém uma única instância do MapLibre e alterna a visibilidade das camadas. `VITE_SATELLITE_TILE_URL` define o provedor de tiles; sem essa variável, a aplicação usa a imagem global da Esri. A camada é observacional e não substitui validação em campo.

### Configuração Compose e documentação

```bash
docker compose --env-file .env -f infra/docker-compose.yml config -q
git diff --check
```

O comando de configuração do Compose precisa de `--env-file .env` porque o arquivo está em `infra/`.

## Evidências observadas neste host

Verificação executada em 28/11/2026:

- Python `3.10.12`.
- `.venv`: FastAPI `0.162.5`, SQLAlchemy `2.0.58`.
- `.venv-airflow`: Airflow `2.11.2`.
- Backend: lint e typecheck sem erros; `27 passed, 10 deselected` na suíte padrão; `37 passed` na suíte completa com PostGIS.
- Frontend: `318` pacotes instalados pelo `npm ci`; lint, typecheck, `1` teste e build aprovados.
- Compose: seis serviços ativos e saudáveis.
- Health da API: HTTP `200` em `http://localhost:18100/health`.

## O que já foi implementado

- Fundação do MVP com API FastAPI, modelos SQLAlchemy/GeoAlchemy2, migrações Alembic e configuração por variáveis de ambiente.
- Health da API e routers de autenticação, propriedades, elementos territoriais, indicadores e alertas.
- Cálculo de área e perímetro a partir de geometrias em SRID 4326, com medida métrica antes da conversão para hectares.
- Identificação de município e módulo fiscal com dados simulados de Minas Gerais, finalidade informativa.
- Registro de inferências com origem, método, confiança quando aplicável e estado de validação.
- Testes unitários e de integração com PostGIS real, incluindo isolamento por schema.
- DAGs Airflow `ingest_sentinel`, `update_climate` e `compute_indicators` e funções geoespaciais em `pipelines/geo`.
- Armazenamento MinIO, proxy nginx e frontend React/TypeScript/Vite com MapLibre.
- Stack Docker Compose, documentação de produto/arquitetura/qualidade e plano de implementação da Camada 1.

Limites atuais:

- dados de território de referência são simulados;
- ingestão raster e clima dependem de insumos externos não versionados;
- não há execução ponta a ponta validada das DAGs com dados reais;
- NDVI, NDWI e estimativas climáticas são indicadores de observação, não diagnóstico, laudo ou garantia de produtividade;
- funcionalidades V2/V3, incluindo simulação e sensores, permanecem planejadas e fora do escopo atual.

## Solução de problemas

| Sintoma | Causa provável | Ação |
|---|---|---|
| `No module named ruff` ou `No module named mypy` | `make` está usando `python3` do sistema | usar `PYTHON=.venv/bin/python` |
| Conflito entre `sqlalchemy>=2.0` e `sqlalchemy<2.0` | API e Airflow instalados na mesma venv | usar `.venv` e `.venv-airflow` separados |
| Testes de integração falham por conexão | `DATABASE_URL` aponta para `db` ou para a porta errada | usar `localhost` e `POSTGRES_PORT` do host |
| Porta já em uso | outro projeto ocupa a porta padrão | ajustar `POSTGRES_PORT`, `API_PORT` ou demais portas em `.env` |
| `airflow dags list` não encontra metadados | `AIRFLOW_HOME` novo sem banco inicializado | executar `airflow db migrate` na `.venv-airflow` |
| Aviso de chunk grande no build | bundle do frontend acima de 500 kB | acompanhar; não invalida o build atual |
| Avisos do `npm audit` | dependências com advisories reportados | revisar antes de atualizar dependências |

## Referências

- [Configuração](configuracao.md)
- [Instalação](instalacao.md)
- [Runbook](runbook.md)
- [Guia de verificação por camada](../quality/guia-verificacao.md)
- [Plano de testes](../quality/plano-testes.md)
- [Stack tecnológica](../architecture/stack-tecnologica.md)
- [README do repositório](../../README.md)
