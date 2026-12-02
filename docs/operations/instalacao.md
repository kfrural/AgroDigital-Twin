# Instalação local

## Pré-requisitos

- Docker Engine 24+ e Docker Compose v2.
- Git.
- 8 GB RAM recomendado para rodar banco + API + frontend + worker localmente.
- Espaço em disco para imagens e cache de rasters.

## Passo a passo (scaffold)

Decisão adotada para este scaffold: usar `docker compose` como caminho canônico de aplicação integrada, porque a proposta indica Docker/Compose. Para instalar dependências Python em venvs locais e executar verificações, usar [Execução local e testes](execucao-e-testes.md).

1. Clonar repositório:

```bash
git clone <url-do-repositorio>
cd AgroDigital-Twin
```

2. Criar arquivo de ambiente:

```bash
cp .env.example .env
```

Substitua os placeholders `change-me` antes de subir o stack, principalmente `AIRFLOW_ADMIN_PASSWORD` e `AIRFLOW__WEBSERVER__SECRET_KEY`.

3. Subir serviços:

```bash
docker compose --env-file .env -f infra/docker-compose.yml up -d --build
```

4. Verificar estado:

```bash
docker compose --env-file .env -f infra/docker-compose.yml ps
docker compose --env-file .env -f infra/docker-compose.yml logs -f api
```

5. Executar migrações (quando API estiver disponível):

```bash
docker compose --env-file .env -f infra/docker-compose.yml exec -T api alembic upgrade head
```

6. Acessar aplicação:

- Proxy/nginx: `http://localhost:8080`
- Frontend direto: `http://localhost:8081`
- API: `http://localhost:8000/api/v1`
- Health: `http://localhost:8000/health`
- Airflow: `http://localhost:8082` (UI e health em `/health`)
- MinIO Console: `http://localhost:9001`

## Serviços esperados no Compose

| Serviço | Função | Porta local sugerida |
|---|---|---:|
| `nginx` | Proxy local | `NGINX_HTTP_PORT=8080` |
| `web` | Web React/MapLibre | `WEB_PORT=8081` |
| `api` | FastAPI | `API_PORT=8000` |
| `airflow-init` | Migração do metadata database e criação do usuário administrador quando ausente | sem porta HTTP |
| `worker` | Scheduler do Airflow e pipelines | sem porta HTTP |
| `airflow-webserver` | UI e API do Airflow | `AIRFLOW_PORT=8082` |
| `db` | PostgreSQL + PostGIS | `POSTGRES_PORT=5432` |
| `minio` | Armazenamento de objetos | `MINIO_API_PORT=9000` / `MINIO_CONSOLE_PORT=9001` |

Os metadados do Airflow ficam no banco `agrodigital_airflow`, separado do banco aplicacional `agrodigital`. Para login, DAGs locais e verificação de sessão, ver [Operação local do Airflow](airflow-local.md).

## Dados iniciais

Decisão adotada para este scaffold: manter dados de referência simulados versionados em `apps/api/src/agrodigital/data/`, porque o MVP depende de município e classificação territorial, mas ainda não possui fonte oficial integrada. Para opções de seed do banco, ver `make seed` no `Makefile`.

## Encerramento e limpeza

```bash
docker compose --env-file .env -f infra/docker-compose.yml down
docker compose --env-file .env -f infra/docker-compose.yml down -v
```

Use `-v` apenas quando quiser apagar os volumes locais.

## Problemas comuns

- **Porta ocupada:** ajustar mapeamento no `.env` ou `compose`.
- **Banco não pronto:** aguardar `healthcheck` antes de migrations.
- **Permissão em volume:** verificar UID/GID dos containers.

## Referências

- [Configuração](configuracao.md)
- [Execução local e testes](execucao-e-testes.md)
- [Runbook](runbook.md)
- [Stack tecnológica](../architecture/stack-tecnologica.md)
