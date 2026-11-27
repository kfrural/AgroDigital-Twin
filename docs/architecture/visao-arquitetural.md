# Visão arquitetural

## Visão geral

A arquitetura proposta é modular, separando apresentação, API, processamento geoespacial, dados e integrações externas. O MVP prioriza modelo digital e sombra digital da propriedade.

## Componentes

| Camada | Responsabilidade | Tecnologia sugerida |
|---|---|---|
| Apresentação | Mapa, cadastro, camadas, painel, validação de sugestões | React + MapLibre (web responsiva) |
| Backend/API | Auth, propriedades, elementos, indicadores, alertas, orquestração | Python + FastAPI |
| Banco geográfico | Geometrias, relações espaciais, histórico, consultas | PostgreSQL + PostGIS |
| Engenharia de dados | Ingestão, validação, transformação, recorte, indicadores | Python, GeoPandas, Rasterio, GDAL, Shapely, Xarray, Airflow |
| Armazenamento de arquivos | Rasters, artefatos, exports, anexos | MinIO; COG/GeoParquet |
| IA | Classificação de cobertura, detecção, anomalias (incremental) | Modelos avaliados por classe/região |
| Infraestrutura | Empacotamento, CI, ambientes, observabilidade, backup | Docker, Docker Compose, GitHub Actions |

## Diagrama lógico

```text
[Usuário Web/Mobile browser]
          |
          v
[Frontend React + MapLibre]
          |
          v
[FastAPI] ------------------------------+
   |         |            |             |
   v         v            v             v
[PostGIS] [MinIO]   [Airflow/Workers] [Fontes externas]
                       |                  |
                       +------------------+
                       | ingestão/processamento
                       v
                [COG/GeoParquet/Indicadores]
```

## Fluxo de dados (MVP)

1. Usuário desenha perímetro no frontend.
2. API valida geometria, calcula área/perímetro e persiste no PostGIS.
3. API identifica município por interseção espacial.
4. API enfileira processamento inicial.
5. Worker consulta/recorta fontes externas (Sentinel-2, IBGE, MDE etc.).
6. Worker gera sugestões e indicadores iniciais com metadados de origem.
7. Usuário valida sugestões; decisões são auditadas.

## Decisões de arquitetura

- Web responsiva primeiro no MVP: [ADR 0001](../decisions/0001-web-responsiva-primeiro.md).
- PostGIS como núcleo geoespacial: [ADR 0002](../decisions/0002-postgis-como-nucleo.md).
- IA incremental e validada: [ADR 0003](../decisions/0003-ia-incremental-e-validada.md).

## Princípios não funcionais

- **Rastreabilidade:** toda sugestão/indicador tem fonte, data, método e versão.
- **Assíncrono para pesado:** processamento de imagem não bloqueia request HTTP.
- **Segurança por padrão:** isolamento por propriedade/organização, mínimo privilégio.
- **Evolução gradual:** evitar Spark/Sedona/IoT obrigatório antes de validar produto.

## Limites explícitos

- Não é gêmeo digital completo no MVP.
- Não fornece validação legal/fundiária/ambiental.
- Resultados automáticos são sugestões/indicadores, não verdade de campo.

## Referências

- [Stack tecnológica](stack-tecnologica.md)
- [Modelo de dados](modelo-dados.md)
- [API](api.md)
- [Proposta](../../proposta.md)
