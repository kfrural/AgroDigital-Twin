# Configuração

## Variáveis de ambiente

Decisão adotada para este scaffold: centralizar configuração em `.env` no desenvolvimento e secret manager nos ambientes remotos, porque a proposta exige segurança e não fixa provedor de secrets.

Decisão adotada para este scaffold: expor `POSTGRES_PORT` e `API_PORT` como variáveis de porta local. Motivo: hosts de desenvolvimento podem já ocupar `5432` ou `8000`; o Makefile carrega `.env` com `--env-file` para todos os alvos Compose.

### Portas locais

| Variável | Exemplo | Obrigatória | Descrição |
|---|---|---|:---:|---|
| `POSTGRES_PORT` | `5432` | Sim | Porta do banco no host |
| `API_PORT` | `8000` | Sim | Porta da API no host |
| `WEB_PORT` | `8081` | Sim | Porta do frontend no host |
| `NGINX_HTTP_PORT` | `8080` | Sim | Porta do proxy no host |
| `AIRFLOW_PORT` | `8082` | Sim | Porta da UI do Airflow no host |
| `MINIO_API_PORT` | `9000` | Sim | Porta S3 do MinIO no host |
| `MINIO_CONSOLE_PORT` | `9001` | Sim | Porta do console do MinIO no host |

### Aplicação

| Variável | Exemplo | Obrigatória | Descrição |
|---|---|:---:|---|
| `APP_ENV` | `development` | Sim | `development`, `staging`, `production` |
| `APP_SECRET_KEY` | `trocar-em-producao` | Sim | Segredo de aplicação/sessão |
| `API_BASE_URL` | `http://localhost:8000/api/v1` | Sim | Base da API |
| `FRONTEND_URL` | `http://localhost:3002` | Sim | Origem permitida CORS |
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
| `AIRFLOW__DATABASE__SQL_ALCHEMY_CONN` | `postgresql+psycopg2://agrodigital:change-me@db:5432/agrodigital_airflow` | Sim | Metadata database do Airflow |
| `AIRFLOW__WEBSERVER__AUTHENTICATE` | `True` | Sim | Exige login na UI do Airflow |
| `AIRFLOW__WEBSERVER__SECRET_KEY` | `change-me` | Sim | Chave de sessão da UI do Airflow |
| `AIRFLOW_ADMIN_USERNAME` | `kfrural` | Sim | Usuário administrador criado no init |
| `AIRFLOW_ADMIN_EMAIL` | `kfrural@example.invalid` | Sim | Email do usuário administrador |
| `AIRFLOW_ADMIN_PASSWORD` | `change-me` | Sim | Senha do usuário administrador; valor real apenas no `.env` local |
| `AIRFLOW_ADMIN_FIRSTNAME` | `Kf` | Não | Primeiro nome do usuário administrador |
| `AIRFLOW_ADMIN_LASTNAME` | `Rural` | Não | Sobrenome do usuário administrador |
| `AIRFLOW_ADMIN_ROLE` | `Admin` | Não | Role do usuário administrador |
| `PROCESSING_MAX_AREA_HA` | `50000` | Não | Limite de segurança para jobs |

### Indicadores e pipeline

| Variável | Exemplo | Obrigatória | Descrição |
|---|---|---|:---:|---|
| `INDICATOR_SERVICE_TOKEN` | `change-me` | Sim | Token lido pela API em `Settings.indicator_service_token`; deve igualar `AGRODIGITAL_SERVICE_TOKEN` |
| `AGRODIGITAL_API_URL` | `http://api:8000/api/v1` | Não | Base da API usada pela task `persist_indicators`; sem ela a task devolve `skipped` |
| `AGRODIGITAL_SERVICE_TOKEN` | `change-me` | Não | Token enviado no cabeçalho `X-Service-Token`; deve igualar `INDICATOR_SERVICE_TOKEN` |
| `AGRODIGITAL_INDICATOR_SOURCE_ID` | `44444444-4444-4444-8444-444444444444` | Não | UUID do `DataSource` associado aos indicadores persistidos |
| `INDICATOR_SOURCE_LABEL` | `simulado` | Não | Rótulo gravado na coluna `source` do Parquet; `simulado` prefixa o método com `[simulado]` |
| `INDICATOR_OBSERVED_AT` | `2026-01-01T00:00:00+00:00` | Não | Sobrescreve a data lógica `ds` como data da observação |

`Decisão adotada para AGD-012: manter dois nomes de variável para o mesmo valor de token, um por serviço.` Motivo: cada serviço lê apenas sua própria configuração; os valores precisam ser iguais no ambiente. Nunca usar token real de produção no `.env.example`.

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
| `CORS_ORIGINS` | `http://localhost:3002` | Sim | Origens permitidas |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://otel:4318` | Não | Exportador OTEL |
| `METRICS_ENABLED` | `true` | Não | Exposição de métricas |

### Frontend

| Variável | Exemplo | Obrigatória | Descrição |
|---|:---:|:---:|:---:|
| `VITE_API_BASE_URL` | `/api/v1` | Não | Base da API no cliente; valor padrão e valor do `.env.example` |
| `VITE_MAP_STYLE_URL` | vazio | Não | Estilo MapLibre externo; sem valor, o mapa usa fallback raster OSM |
| `VITE_MAP_API_KEY` | vazio | Não | Chave substituída no estilo externo, quando aplicável |
| `VITE_GEOCODER_URL` | `https://nominatim.openstreetmap.org/search` | Não | Endpoint da busca de localização |
| `VITE_SATELLITE_TILE_URL` | URL pública da Esri | Não | Fonte dos tiles da base de satélite |
| `API_PROXY_TARGET` | `http://localhost:18100` | Não | Destino do proxy `/api` do Vite dev server; não entra no build do Compose |

`VITE_API_BASE_URL` mantém o cliente na mesma origem do HTML (`/api/v1`), evitando CORS: o nginx do Compose e o Vite dev server encaminham `/api` para a API. O dev server usa a porta `3002` com `strictPort: true` e lê `API_PROXY_TARGET`; o Compose passa apenas as variáveis `VITE_*` como build args do serviço `web`. `API_BASE_URL` e `CORS_ORIGINS` descritos acima configuram a API e não são a base usada pelo cliente.

Todas as variáveis `VITE_*` são incorporadas ao bundle público no build. Não fornecer nelas segredo, token de API ou chave real de mapa: o conteúdo fica visível ao navegador. `.env.example` traz apenas placeholders ou valores públicos. O token de login é guardado em `sessionStorage` sob `agrodigital.token` e enviado como `Authorization: Bearer <token>`; nenhuma credencial real deve ser versionada.

## `.env.example`

```dotenv
POSTGRES_USER=agrodigital
POSTGRES_PASSWORD=change-me
POSTGRES_DB=agrodigital
POSTGRES_PORT=5432

DATABASE_URL=postgresql+psycopg://agrodigital:change-me@db:5432/agrodigital
JWT_SECRET=change-me
CORS_ORIGINS=["http://localhost:3002","http://localhost:8080"]

MINIO_ROOT_USER=change-me
MINIO_ROOT_PASSWORD=change-me
MINIO_ENDPOINT=http://minio:9000
MINIO_BUCKET=agrodigital
MINIO_API_PORT=9000
MINIO_CONSOLE_PORT=9001

API_PORT=8000
WEB_PORT=8081
NGINX_HTTP_PORT=8080
AIRFLOW_PORT=8082

AIRFLOW__CORE__EXECUTOR=LocalExecutor
AIRFLOW__CORE__LOAD_EXAMPLES=False
AIRFLOW__CORE__DAGS_FOLDER=/opt/airflow/pipelines/dags
AIRFLOW__DATABASE__SQL_ALCHEMY_CONN=postgresql+psycopg2://agrodigital:change-me@db:5432/agrodigital_airflow
AIRFLOW__WEBSERVER__AUTHENTICATE=True
AIRFLOW__WEBSERVER__SECRET_KEY=change-me
AIRFLOW_ADMIN_USERNAME=kfrural
AIRFLOW_ADMIN_EMAIL=kfrural@example.invalid
AIRFLOW_ADMIN_PASSWORD=change-me

SENTINEL_STAC_PATH=/opt/airflow/data/sentinel/catalog.json
PROPERTY_GEOJSON_PATH=/opt/airflow/data/property.geojson
RASTER_RED_PATH=/opt/airflow/data/sentinel/property_B04.tif
RASTER_NIR_PATH=/opt/airflow/data/sentinel/property_B08.tif
RASTER_GREEN_PATH=/opt/airflow/data/sentinel/property_B03.tif
RASTER_CLOUD_PATH=/opt/airflow/data/sentinel/cloud_mask.tif
CLIPPED_RASTER_PATH=/opt/airflow/data/sentinel/property_clipped.tif

CLIMATE_SOURCE=INMET
INMET_PATH=/opt/airflow/data/climate/inmet.csv
NASA_POWER_PATH=/opt/airflow/data/climate/nasa_power.csv
CLIMATE_OUTPUT_PATH=/opt/airflow/data/climate/climate.parquet

PLOTS_PATH=/opt/airflow/data/plots.geojson
INDICATORS_OUTPUT=/opt/airflow/data/indicators.parquet
INDICATOR_SOURCE_LABEL=simulado

INDICATOR_SERVICE_TOKEN=change-me
AGRODIGITAL_API_URL=http://api:8000/api/v1
AGRODIGITAL_SERVICE_TOKEN=change-me
AGRODIGITAL_INDICATOR_SOURCE_ID=44444444-4444-4444-8444-444444444444

VITE_API_BASE_URL=/api/v1
VITE_MAP_STYLE_URL=
VITE_MAP_API_KEY=
VITE_GEOCODER_URL=https://nominatim.openstreetmap.org/search
VITE_SATELLITE_TILE_URL=https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}

# Variável do Vite dev server; não entra no build do Compose.
API_PROXY_TARGET=http://localhost:18100
```

## Boas práticas

- Não commitar `.env`.
- Rotacionar segredos ao promover para produção.
- Usar valores diferentes por ambiente.
- Validar configuração na inicialização (fail fast).

## Referências

- [Instalação](instalacao.md)
- [Execução local e testes](execucao-e-testes.md)
- [Segurança e LGPD](../architecture/seguranca-lgpd.md)
- [Deploy](deploy.md)
