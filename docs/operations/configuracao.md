# Configuração

## Variáveis de ambiente

Decisão adotada para este scaffold: centralizar configuração em `.env` no desenvolvimento e secret manager nos ambientes remotos, porque a proposta exige segurança e não fixa provedor de secrets.

### Aplicação

| Variável | Exemplo | Obrigatória | Descrição |
|---|---|:---:|---|
| `APP_ENV` | `development` | Sim | `development`, `staging`, `production` |
| `APP_SECRET_KEY` | `trocar-em-producao` | Sim | Segredo de aplicação/sessão |
| `API_BASE_URL` | `http://localhost:8000/api/v1` | Sim | Base da API |
| `FRONTEND_URL` | `http://localhost:3000` | Sim | Origem permitida CORS |
| `LOG_LEVEL` | `INFO` | Sim | Nível de log |

### Banco e geoespacial

| Variável | Exemplo | Obrigatória | Descrição |
|---|---|:---:|---|
| `DATABASE_URL` | `postgresql+psycopg://agro:agro@db:5432/agro` | Sim | Conexão PostGIS |
| `DB_POOL_SIZE` | `10` | Não | Pool de conexões |
| `DEFAULT_SRID` | `4326` | Sim | SRID canônico |
| `METRIC_CRS_MODE` | `geography` | Sim | `geography` ou `utm_auto` |

### Fila e processamento

| Variável | Exemplo | Obrigatória | Descrição |
|---|---|:---:|---|
| `REDIS_URL` | `redis://redis:6379/0` | Sim | Fila/cache |
| `WORKER_CONCURRENCY` | `4` | Não | Concorrência do worker |
| `AIRFLOW__CORE__FERNET_KEY` | `...` | Sim em staging/prod | Criptografia Airflow |
| `PROCESSING_MAX_AREA_HA` | `50000` | Não | Limite de segurança para jobs |

### Armazenamento de objetos

| Variável | Exemplo | Obrigatória | Descrição |
|---|---|:---:|---|
| `S3_ENDPOINT` | `http://minio:9000` | Sim | Endpoint MinIO/S3 |
| `S3_ACCESS_KEY` | `minioadmin` | Sim | Credencial |
| `S3_SECRET_KEY` | `minioadmin` | Sim | Segredo |
| `S3_BUCKET_RAW` | `agro-raw` | Sim | Dados brutos |
| `S3_BUCKET_DERIVED` | `agro-derived` | Sim | Dados processados |

### Integrações externas

| Variável | Exemplo | Obrigatória | Descrição |
|---|---|:---:|---|
| `SENTINEL_API_URL` | `https://...` | Não | Endpoint/provider Sentinel |
| `SENTINEL_API_TOKEN` | `secret` | Não | Token, se necessário |
| `INMET_API_URL` | `https://...` | Não | Fonte meteorológica |
| `NASA_POWER_API_URL` | `https://...` | Não | Fonte meteorológica alternativa |
| `ENABLE_CAR_LAYER` | `false` | Não | Habilita camada SICAR/CAR |

### Segurança e observabilidade

| Variável | Exemplo | Obrigatória | Descrição |
|---|---|:---:|---|
| `JWT_ISSUER` | `https://idp.local/realms/agro` | Sim | Emissor OIDC/JWT |
| `JWT_AUDIENCE` | `agro-api` | Sim | Audiência do token |
| `CORS_ORIGINS` | `http://localhost:3000` | Sim | Origens permitidas |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://otel:4318` | Não | Exportador OTEL |
| `METRICS_ENABLED` | `true` | Não | Exposição de métricas |

## `.env.example`

```dotenv
# App
APP_ENV=development
APP_SECRET_KEY=change-me
API_BASE_URL=http://localhost:8000/api/v1
FRONTEND_URL=http://localhost:3000
LOG_LEVEL=INFO

# Database
DATABASE_URL=postgresql+psycopg://agro:agro@db:5432/agro
DB_POOL_SIZE=10
DEFAULT_SRID=4326
METRIC_CRS_MODE=geography

# Queue/processing
REDIS_URL=redis://redis:6379/0
WORKER_CONCURRENCY=2
PROCESSING_MAX_AREA_HA=50000

# Object storage
S3_ENDPOINT=http://minio:9000
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=minioadmin
S3_BUCKET_RAW=agro-raw
S3_BUCKET_DERIVED=agro-derived

# Integrations
SENTINEL_API_URL=
SENTINEL_API_TOKEN=
INMET_API_URL=
NASA_POWER_API_URL=
ENABLE_CAR_LAYER=false

# Security/observability
JWT_ISSUER=http://localhost:8081/realms/agro
JWT_AUDIENCE=agro-api
CORS_ORIGINS=http://localhost:3000
OTEL_EXPORTER_OTLP_ENDPOINT=
METRICS_ENABLED=true
```

## Boas práticas

- Não commitar `.env`.
- Rotacionar segredos ao promover para produção.
- Usar valores diferentes por ambiente.
- Validar configuração na inicialização (fail fast).

## Referências

- [Instalação](instalacao.md)
- [Segurança e LGPD](../architecture/seguranca-lgpd.md)
- [Deploy](deploy.md)
