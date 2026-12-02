# Stack tecnológica

## Stack proposta

| Área | Tecnologia | Papel | Observação |
|---|---|---|---|
| Frontend | React | Aplicação web responsiva | MVP prioriza web responsiva |
| Mapa | MapLibre GL JS | Visualização e edição cartográfica | Camadas raster/vetor |
| Backend | Python 3.12+ / FastAPI | API REST, auth, orquestração | Assíncrono para I/O |
| Banco | PostgreSQL 16 + PostGIS 3.4 | Dados operacionais e geoespaciais | Núcleo do modelo espacial |
| Geoprocessamento | GeoPandas, Shapely, GDAL, Rasterio, Xarray | Vetor/raster/índices | Processamento sob demanda |
| Análises terreno/hidro | GRASS GIS, WhiteboxTools | Declividade, fluxo, microbacias | Uso conforme necessidade do módulo |
| Orquestração | Airflow | Pipelines periódicos | Ingestão, clima, indicadores |
| Armazenamento objeto | MinIO | Rasters, anexos, artefatos | Compatível S3 |
| Formatos analíticos | COG, GeoParquet | Raster/vetor eficiente | Rastreabilidade por metadados |
| Infra | Docker, Docker Compose | Ambiente local e empacotamento | Base para CI/CD |
| CI | GitHub Actions | Lint, testes, build, publicação | Ambientes separados |
| Observabilidade | Logs estruturados + métricas + traces | Diagnóstico e operação | Decisão de ferramenta no scaffold |

## Decisões adotadas para este scaffold

- `Decisão adotada para este scaffold: usar React + MapLibre no frontend MVP.` Motivo: a proposta recomenda web responsiva primeiro e MapLibre para cartografia.
- `Decisão adotada para este scaffold: usar Celery/Redis ou worker equivalente para tarefas curtas disparadas pela API, mantendo Airflow para agendas periódicas.` Motivo: a proposta cita Airflow para processos periódicos e também precisa de processamento assíncrono sob demanda.
- `Decisão adotada para este scaffold: usar OpenTelemetry + Prometheus + Grafana + Loki como stack de observabilidade padrão.` Motivo: a proposta exige logs/monitoramento, mas não fixa ferramentas.
- `Decisão adotada para este scaffold: autenticação OIDC/JWT com provider configurável (Keycloak em dev/homolog).` Motivo: a proposta exige auth/controle de acesso, mas não define IdP.
- `Decisão adotada para este scaffold: fixar apache-airflow>=2.9,<3.` Motivo: DAGs e guia de verificação usam CLI e padrões Airflow 2.x; a faixa evita que uma versão 3.x altere o contrato operacional sem decisão explícita.
- Decisão adotada para este scaffold: manter metadados do Airflow no banco `agrodigital_airflow`, separado do banco aplicacional. Motivo: ambos usam Alembic e a tabela `alembic_version` não pode compartilhar revisões.
- `Decisão adotada para este scaffold: usar bitnamilegacy/minio:latest no Compose local.` Motivo: a imagem `minio/minio` do Docker Hub deixou de ser publicamente pullável; a tag Bitnami legacy atende ao uso local sem exigir licença AIStor.

## Critérios para adoção de tecnologias avançadas

| Tecnologia | Só adotar quando | Evitar no MVP |
|---|---|---|
| Apache Spark/Sedona | Volume/computação justificar distribuição | Sim |
| App móvel nativo | Validação mostrar necessidade real | Sim |
| Modelos IA complexos | Houver dados rotulados e validação por classe/região | Sim |
| Sensores IoT reais | Caso de uso validado e governança definida | Sim |

## Compatibilidade e padrões

- **SRID armazenamento:** 4326 para geometrias geográficas.
- **Cálculo métrico:** usar geografia ou reprojeção apropriada (ex.: UTM local) para área/perímetro.
- **Formatos de troca:** GeoJSON para API; COG para raster; GeoParquet para vetores analíticos.
- **Versionamento:** migrations de banco, versionamento de pipelines/modelos e metadados de fonte.

## Referências

- [Visão arquitetural](visao-arquitetural.md)
- [Modelo de dados](modelo-dados.md)
- [Instalação](../operations/instalacao.md)
