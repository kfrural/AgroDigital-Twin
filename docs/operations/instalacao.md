# Instalação local

## Pré-requisitos

- Docker Engine 24+ e Docker Compose v2.
- Git.
- 8 GB RAM recomendado para rodar banco + API + frontend + worker localmente.
- Espaço em disco para imagens e cache de rasters.

## Passo a passo (scaffold)

Decisão adotada para este scaffold: usar `docker compose` como caminho único de instalação local, porque a proposta indica Docker/Compose e ainda não fixa estrutura de repositório de código.

1. Clonar repositório:

```bash
git clone <url-do-repositorio>
cd AgroDigital-Twin
```

2. Criar arquivo de ambiente:

```bash
cp .env.example .env
```

3. Subir serviços:

```bash
docker compose -f infra/docker-compose.yml up -d --build
```

4. Verificar estado:

```bash
docker compose -f infra/docker-compose.yml ps
docker compose -f infra/docker-compose.yml logs -f api
```

5. Executar migrações (quando API estiver disponível):

```bash
docker compose -f infra/docker-compose.yml exec api alembic upgrade head
```

6. Acessar aplicação:

- Proxy/nginx: `http://localhost:8080`
- Frontend direto: `http://localhost:8081`
- API: `http://localhost:8000/api/v1`
- Health: `http://localhost:8000/health/ready`
- Airflow: `http://localhost:8082`
- MinIO Console: `http://localhost:9001`

## Serviços esperados no Compose

| Serviço | Função | Porta local sugerida |
|---|---|---:|
| frontend | Web React/MapLibre | 3000 |
| api | FastAPI | 8000 |
| worker | Processamento assíncrono | - |
| scheduler | Airflow/agenda | 8080 |
| db | PostgreSQL + PostGIS | 5432 |
| minio | Armazenamento objeto | 9000/9001 |
| redis | Fila/cache | 6379 |

## Dados iniciais

Decisão adotada para este scaffold: fornecer seed com malhas municipais e tabela de módulos fiscais para ambiente de desenvolvimento, porque MVP depende de município e classificação territorial.

```bash
docker compose exec api python scripts/seed_reference_data.py
```

## Encerramento e limpeza

```bash
docker compose -f infra/docker-compose.yml down
# Remover volumes apenas se quiser apagar dados locais:
docker compose -f infra/docker-compose.yml down -v
```

## Problemas comuns

- **Porta ocupada:** ajustar mapeamento no `.env` ou `compose`.
- **Banco não pronto:** aguardar `healthcheck` antes de migrations.
- **Permissão em volume:** verificar UID/GID dos containers.

## Referências

- [Configuração](configuracao.md)
- [Runbook](runbook.md)
- [Stack tecnológica](../architecture/stack-tecnologica.md)
