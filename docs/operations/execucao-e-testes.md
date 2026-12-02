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
| `web` | Build React estático servido por nginx, com fallback de SPA |
| `nginx` | Proxy local para a aplicação e a API |
| `minio` | Armazenamento de objetos compatível com S3 |

Endereços padrão de `.env.example`:

| Serviço | Endereço |
|---|---|
| Proxy/nginx | `http://localhost:8080` — build real da web e API em `/api/v1` |
| Frontend direto | `http://localhost:8081` — build real da web em nginx |
| Frontend Vite (dev) | `http://localhost:3002` — apenas com `npm run dev`, fora do Compose |
| API | `http://localhost:8000/api/v1` |
| Health da API | `http://localhost:8000/health` |
| Airflow | `http://localhost:8082` |
| Login do Airflow | Usuário em `AIRFLOW_ADMIN_USERNAME`; senha apenas em `.env` |
| Health do Airflow | `http://localhost:8082/health` |
| MinIO API | `http://localhost:9000` |
| MinIO Console | `http://localhost:9001` |
| PostgreSQL/PostGIS | `localhost:5432` |

Substitua as portas pelos valores definidos em `.env` quando houver override. Neste host: health da API em `http://localhost:18100/health` e banco em `localhost:15432`.

`make dev-up` serve a aplicação React reconstruída, não o HTML placeholder: em `8081` o build estático vem do serviço `web` e em `8080` o mesmo build passa pelo proxy nginx. O cliente chama `/api/v1` na mesma origem, sem CORS. O dev server em `3002` é uma opção separada, com proxy `/api` para `API_PROXY_TARGET` (padrão `http://localhost:18100`) e `strictPort: true`. Como o Compose entrega um build estático, mudanças no código exigem rebuild da imagem `web`. Não há dados simulados na home: propriedades e medidas vêm da API. A interface pública oferece cadastro em `/cadastro`, que chama `POST /api/v1/auth/register`, e login em `/login`.

Comandos úteis:

```bash
docker compose --env-file .env -f infra/docker-compose.yml ps
curl -fsS http://localhost:8082/health
docker compose --env-file .env -f infra/docker-compose.yml logs -f api
docker compose --env-file .env -f infra/docker-compose.yml exec -T worker airflow dags list
make dev-down
```

O metadata database do Airflow fica em `agrodigital_airflow`, separado do banco aplicacional `agrodigital`. O script `infra/db/init/01-create-airflow-db.sql` cria esse banco na primeira inicialização do volume do Postgres.

A UI do Airflow exige login. O serviço `airflow-init` cria o usuário definido em `AIRFLOW_ADMIN_USERNAME` somente quando ele está ausente, preservando sessões entre restarts. Alterar `AIRFLOW_ADMIN_PASSWORD` no `.env` não altera a senha de um usuário existente; a rotação é manual e explícita pela CLI `airflow users reset-password`. A senha real fica apenas no `.env` local; `.env.example` contém somente placeholder. O guia [Operação local do Airflow](airflow-local.md) documenta login, DAGs e verificação de sessão.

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

Resultados observados na verificação da AGD-051:

- `lint`: `All checks passed!`.
- `typecheck`: `Success: no issues found in 23 source files`.
- `test`: `28 passed, 4 skipped, 17 deselected in 0.04s`.

Se o interpretador da venv não for informado, o `Makefile` usa `python3` do sistema, que não tem Ruff, Mypy nem as dependências instaladas. Nesse caso, os comandos falham com `No module named ruff` ou erro semelhante.

### Integração com PostGIS real

Os testes de integração exigem `DATABASE_URL` com driver PostgreSQL e não herdam automaticamente o valor interno do Compose (`db:5432`). A URL do `.env` precisa ser reescrita para `localhost` e para a porta publicada do banco. Ao recompor a URL com SQLAlchemy, use `render_as_string(hide_password=False)`: a representação padrão de `make_url` mascara a senha como `***`, o que causa `password authentication failed`.

```bash
set -a; . .env; set +a
export DATABASE_URL=$(.venv/bin/python -c "from sqlalchemy.engine import make_url; import os; print(make_url(os.environ['DATABASE_URL']).set(host='localhost', port=15432).render_as_string(hide_password=False))")
PYTHONPATH=apps/api/src:pipelines .venv/bin/python -m pytest apps/api/tests/integration/test_property_management.py -q -o addopts=''
```

Resultado observado na verificação original da AGD-051: `7 passed in 1.10s` (reexecução: `7 passed in 1.01s`). Após a correção dos achados da revisão final, a suíte completa de integração terminou com `23 passed in 3.34s`. Não imprimir a URL nem a senha no terminal compartilhado ou em relatórios.

A suíte completa de integração pode ser executada com `-m integration` ou com `-m ""`, conforme o estado do banco local. Cada teste de integração cria um schema exclusivo `test_<uuid>` e remove apenas esse schema no teardown. As tabelas compartilhadas em `public` não são apagadas.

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

Resultados observados na verificação da AGD-053:

- ESLint e `tsc --noEmit` concluídos sem saída de erro;
- Vitest: `11` arquivos e `75` testes aprovados, com avisos do React Router sobre future flags;
- build concluído com `113` módulos transformados, chunk JS de `1.097,40 kB` (`307,27 kB` gzip) e aviso de chunk maior que 500 kB.

A suíte não é livre de avisos: permanecem os avisos do React Router sobre `v7_startTransition` e `v7_relativeSplatPath`, o aviso de chunk acima de 500 kB e os avisos do `npm audit` na instalação das dependências. Nenhum invalida os comandos, mas todos devem ser acompanhados. Na verificação inicial, uma execução com comandos em paralelo falhou no teste de arraste de vértice: o texto da propriedade aparece antes de o efeito do `MapCanvas` criar os marcadores, e o teste lia o marcador de forma síncrona. O diagnóstico foi corrigido no próprio teste com `waitFor` condicional pelo marcador do `MapCanvas` (commit `a0c6ec7`). Depois da correção, o teste passou em execuções direcionadas repetidas, na suíte completa sequencial e na suíte completa sob a mesma carga paralela que gerou a falha.

A barra de localização consulta o Nominatim do OpenStreetMap diretamente do navegador, limitada ao Brasil. A consulta ocorre somente ao enviar o formulário, nunca por digitação automática, e respeita o intervalo mínimo de um segundo. `VITE_GEOCODER_URL` permite trocar o endpoint. A dependência externa é mockada nos testes; para usar a busca na aplicação é necessário acesso à rede. O resultado apenas centraliza o mapa e não altera o perímetro.

O controle de base `Ruas`/`Satélite` mantém uma única instância do MapLibre e alterna a visibilidade das camadas. `VITE_SATELLITE_TILE_URL` define o provedor de tiles; sem essa variável, a aplicação usa a imagem global da Esri. A camada é observacional e não substitui validação em campo.

### Configuração Compose e documentação

```bash
docker compose --env-file .env -f infra/docker-compose.yml config -q
git diff --check
```

O comando de configuração do Compose precisa de `--env-file .env` porque o arquivo está em `infra/`.

## Evidências observadas neste host

Verificação da Task 7 (AGD-051) executada em 28/11/2026 no worktree `/tmp/opencode/AgroDigital-Twin/feature/AGD-051-gestao-propriedades`, com BASE `56dc3c0`. O worktree não possui `.venv` próprio; foi usado o interpretador absoluto `/home/kfrural/Documentos/github/AgroDigital-Twin/.venv/bin/python`. Nenhuma credencial real foi impressa. Os números de frontend desta seção são históricos da AGD-051; a verificação atual está registrada abaixo.

| Comando | Saída observada |
|---|---|
| `make lint PYTHON="$PYTHON"` | `All checks passed!` (saída 0) |
| `make typecheck PYTHON="$PYTHON"` | `Success: no issues found in 23 source files` (saída 0) |
| `make test PYTHON="$PYTHON"` | `collected 55 items / 23 deselected / 32 selected`; `28 passed, 4 skipped, 23 deselected in 0.04s` (saída 0) |
| `pytest apps/api/tests/integration -q -o addopts=''` com `DATABASE_URL` reescrito para `localhost:15432` | `23 passed in 3.34s` (saída 0) |
| `npm --prefix apps/web run lint` | sem saída de erro (saída 0) |
| `npm --prefix apps/web run typecheck` | sem saída de erro (saída 0) |
| `npm --prefix apps/web test` | `Test Files 13 passed (13)`; `Tests 54 passed (54)`; avisos do React Router sobre future flags (saída 0) |
| `npm --prefix apps/web run build` | `✓ 109 modules transformed`; `dist/assets/index-DYp979v4.js 1,093.63 kB │ gzip: 306.38 kB`; aviso de chunk acima de 500 kB; `✓ built in 1.96s` (saída 0) |
| `docker compose -f infra/docker-compose.yml config -q` no worktree | falha: variáveis `AIRFLOW_ADMIN_PASSWORD`, `AIRFLOW_ADMIN_USERNAME` e `AIRFLOW__WEBSERVER__SECRET_KEY` não estão definidas no worktree (saída 1) |
| `docker compose --env-file /home/kfrural/Documentos/github/AgroDigital-Twin/.env -f infra/docker-compose.yml config -q` | sem saída (saída 0) |

A primeira tentativa da integração falhou com `password authentication failed for user "agrodigital"` porque `print(make_url(...))` mascarou a senha como `***` na URL exportada. Com `render_as_string(hide_password=False)`, a verificação passou; na reverificação final, os 23 testes de integração passaram. A falha era do comando de verificação, não do banco ou da aplicação.

### Verificação da Task 6 (AGD-053)

Executada em 29/11/2026 no worktree `/tmp/opencode/AgroDigital-Twin/feature/AGD-053-refazer-frontend`, com BASE `4bb41e7` e os comandos em sequência. O worktree não possui `.env` nem `.venv`: o `.env` do repositório principal foi referenciado por link simbólico temporário apenas durante o comando do Compose, removido em seguida, e o interpretador absoluto `/home/kfrural/Documentos/github/AgroDigital-Twin/.venv/bin/python` foi passado por `PYTHON`. Nenhuma credencial real foi impressa.

| Comando | Saída observada |
|---|---|
| `npm --prefix apps/web run lint` | sem saída de erro (saída 0) |
| `npm --prefix apps/web run typecheck` | sem saída de erro (saída 0) |
| `npm --prefix apps/web test -- --run` | `Test Files 11 passed (11)`; `Tests 68 passed (68)`; avisos do React Router sobre future flags (saída 0) |
| `npm --prefix apps/web run build` | `✓ 113 modules transformed`; `dist/assets/index-B3dK5BIb.js 1,097.40 kB │ gzip: 307.27 kB`; aviso de chunk acima de 500 kB; `✓ built in 3.71s` (saída 0) |
| `make lint PYTHON="$PYTHON"` | `All checks passed!` (saída 0) |
| `make typecheck PYTHON="$PYTHON"` | `Success: no issues found in 23 source files` (saída 0) |
| `make test PYTHON="$PYTHON"` | `collected 55 items / 23 deselected / 32 selected`; `28 passed, 4 skipped, 23 deselected in 0.06s` (saída 0) |
| `docker compose --env-file .env -f infra/docker-compose.yml config -q` | sem saída (saída 0) |
| `git diff --check` | sem saída (saída 0) |

A integração com PostGIS real não foi reexecutada nesta task; o resultado histórico da AGD-051 permanece registrado acima.

Após o commit `a0c6ec7`, o teste de arraste de vértice passou a aguardar, com `waitFor`, a existência do marcador criado pelo efeito do `MapCanvas` antes de manipulá-lo. A verificação adicional foi:

| Comando | Saída observada |
|---|---|
| `npm --prefix apps/web test -- --run src/pages/PropertyPage.test.tsx` (3 execuções) | `Test Files  1 passed (1)`; `Tests  20 passed (20)` em cada execução |
| `npm --prefix apps/web test -- --run` | `Test Files  11 passed (11)`; `Tests  68 passed (68)` |
| `npm --prefix apps/web test -- --run` em paralelo com lint, typecheck, build e verificações Python | `Test Files  11 passed (11)`; `Tests  68 passed (68)` |

A falha intermitente está, portanto, corrigida e verificada; os avisos de React Router, chunk acima de 500 kB e `npm audit` permanecem conforme registrado na seção frontend.

### Fluxo AGD-051 documentado

- Login local: a interface envia `username` e `password` como formulário para `POST /auth/token` e guarda o token em `sessionStorage` sob `agrodigital.token`; as chamadas seguintes usam `Authorization: Bearer <token>`. Em resposta `401`, o token é removido e a interface oferece caminho para `/login`. Não há cadastro de usuário na interface: usuários vêm da API ou do seed.
- Base da API: o padrão de `VITE_API_BASE_URL` é `/api/v1`, na mesma origem da interface. O nginx do Compose e o Vite dev server encaminham `/api` para a API, sem CORS; `API_PROXY_TARGET` define o destino do proxy no dev server.
- Cadastro: polígono desenhado em SRID 4326; área e perímetro calculados no backend em UTM antes de hectares e metros.
- Lista: `GET /properties` em array simples, com filtros `name`, `municipality`, `state` e `size_class`, sem envelope de cursor. A interface fixa `limit=100` e não expõe `offset`; contagem e área total exibidas são da página carregada.
- Detalhe e edição: `GET /properties/{id}`, `PATCH /properties/{id}` e `PUT /properties/{id}/geometry` com mínimo de três vértices; a geometria atualizada preserva município, UF e módulo fiscal e não gera novas inferências.
- Edição de vértices: o MapCanvas altera as overlays sem recriar o mapa nem trocar o estilo.
- Exclusão: física, restrita a `owner_id`, com confirmação em duas etapas na interface.

Limitações registradas:

- Inferências são observações rastreáveis, não diagnóstico, produtividade ou regularização ambiental/fundiária; dados territoriais e climáticos de referência podem ser simulados e devem estar identificados como tal.
- A alternância de mapa com satélite (AGD-050) está no PR #51, em `Revisão`, e não integra esta branch.
- A gestão de propriedades (AGD-051) foi mesclada pelo PR #53; o cartão da issue #52 está em `Concluído`.
- A documentação e as verificações do Airflow local (AGD-052, issue #54) foram mescladas pelo PR #58; a sessão administrativa é preservada entre restarts do Compose.
- A reconstrução do frontend (AGD-053, issue #55) foi mesclada pelos PRs #56 e #57; o cartão da issue #55 está em `Concluído`.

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
- Gestão de propriedades ponta a ponta (AGD-051): login na web com token Bearer em `sessionStorage`, cadastro com polígono desenhado, listagem filtrável em array simples, detalhe por id, edição de metadados e vértices e exclusão física com confirmação e isolamento por `owner_id`.
- Frontend reconstruído e integrado ao Compose (AGD-053): build real em nginx nas portas `8081` e `8080`, dev server em `3002` com proxy `/api`, base da API em `/api/v1`, identidade visual própria e remoção de dados simulados da home.

Limites atuais:

- dados de território de referência são simulados;
- ingestão raster e clima dependem de insumos externos não versionados;
- não há execução ponta a ponta validada das DAGs com dados reais;
- NDVI, NDWI e estimativas climáticas são indicadores de observação, não diagnóstico, laudo ou garantia de produtividade;
- a camada de satélite de AGD-050 permanece em PR separado;
- a home não apresenta sugestões, alertas ou camadas temáticas simuladas; `inferences` reais da API podem aparecer na ficha com origem, data, método, confiança quando aplicável e estado de validação;
- funcionalidades V2/V3, incluindo simulação e sensores, permanecem planejadas e fora do escopo atual.

## Solução de problemas

| Sintoma | Causa provável | Ação |
|---|---|---|
| `No module named ruff` ou `No module named mypy` | `make` está usando `python3` do sistema | usar `PYTHON=.venv/bin/python` |
| Conflito entre `sqlalchemy>=2.0` e `sqlalchemy<2.0` | API e Airflow instalados na mesma venv | usar `.venv` e `.venv-airflow` separados |
| Testes de integração falham por conexão | `DATABASE_URL` aponta para `db` ou para a porta errada | usar `localhost` e `POSTGRES_PORT` do host |
| `password authentication failed` após recompor a URL com `make_url` | representação padrão mascara a senha como `***` | usar `render_as_string(hide_password=False)` sem imprimir a URL |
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
