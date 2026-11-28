# API do MVP

## Convenções

- Base URL: `/api/v1`
- Formato: JSON; geometrias em GeoJSON (RFC 7946) no campo `geometry`.
- Datas: ISO 8601 UTC (`2026-11-27T12:00:00Z`).
- Autenticação: `Authorization: Bearer <jwt>`.
- IDs: UUID.
- Paginação: cursor-based por padrão.

Decisão adotada para este scaffold: usar paginação por cursor (`limit`, `cursor`) para listas potencialmente grandes, porque evita inconsistências de offset em dados mutáveis.

## Erros

Formato padrão:

```json
{
  "error": {
    "code": "validation_error",
    "message": "Geometria inválida.",
    "details": [{"field": "geometry", "issue": "self_intersection"}],
    "request_id": "req_01..."
  }
}
```

| HTTP | code | Uso |
|---:|---|---|
| 400 | `validation_error` | Payload, SRID, geometria, campos obrigatórios |
| 401 | `unauthorized` | Token ausente/inválido |
| 403 | `forbidden` | Sem permissão na propriedade/organização |
| 404 | `not_found` | Recurso inexistente ou fora do escopo autorizado |
| 409 | `conflict` | Conflito de versão/sincronização |
| 422 | `unprocessable_entity` | Regra de negócio inválida |
| 429 | `rate_limited` | Limite de requisições |
| 500 | `internal_error` | Falha inesperada |

## Paginação

Request:

```http
GET /api/v1/properties/{propertyId}/elements?limit=50&cursor=eyJpZCI6Ii4uLiJ9
```

Response:

```json
{
  "data": [],
  "pagination": {
    "limit": 50,
    "next_cursor": "eyJpZCI6Ii4uLiJ9",
    "has_more": true
  }
}
```

## Auth

### POST `/auth/register`
Cria usuário.

```json
{
  "name": "Produtor Exemplo",
  "email": "produtor@exemplo.org",
  "password": "minimo-12-caracteres"
}
```

`201 Created`

```json
{
  "data": {
    "id": "uuid",
    "name": "Produtor Exemplo",
    "email": "produtor@exemplo.org"
  }
}
```

### POST `/auth/login`
Autentica usuário.

```json
{ "email": "produtor@exemplo.org", "password": "..." }
```

`200 OK`

```json
{
  "data": {
    "access_token": "jwt",
    "token_type": "Bearer",
    "expires_in": 3600
  }
}
```

### GET `/auth/me`
Retorna usuário autenticado. `200 OK`.

## Propriedades

### POST `/properties`
Cria propriedade com perímetro.

```json
{
  "name": "Sítio Boa Água",
  "geometry": {
    "type": "Polygon",
    "coordinates": [[[-44.1,-19.9],[-44.0,-19.9],[-44.0,-19.8],[-44.1,-19.8],[-44.1,-19.9]]]
  },
  "activities": ["pecuaria_leiteira", "agricultura_anual"]
}
```

`201 Created`

```json
{
  "data": {
    "id": "uuid",
    "name": "Sítio Boa Água",
    "area_ha": 42.31,
    "perimeter_m": 2810.4,
    "municipality": {"ibge_code": "3123456", "name": "Município", "uf": "MG"},
    "territorial_class_reference": "pequena",
    "fiscal_module_ha": 20.0,
    "validation": {"geometry_valid": true}
  }
}
```

### GET `/properties`
Lista propriedades do usuário/organização. Suporta `limit`, `cursor`.

### GET `/properties/{propertyId}`
Detalhe da propriedade, resumo e metadados.

### PATCH `/properties/{propertyId}`
Atualiza nome, atividades ou metadados não geométricos.

### PUT `/properties/{propertyId}/geometry`
Atualiza perímetro; recalcula área/perímetro/município/classificação.

### POST `/properties/{propertyId}/process`
Dispara processamento inicial/reprocessamento.

```json
{ "mode": "initial", "sources": ["sentinel2", "ibge", "mde"] }
```

`202 Accepted`

```json
{ "data": { "job_id": "uuid", "status": "queued" } }
```

## Elementos

### POST `/properties/{propertyId}/elements`
Cria elemento interno ou registra sugestão validada.

```json
{
  "category": "productive_area",
  "subtype": "pasture",
  "name": "Piquete 1",
  "geometry": {"type": "Polygon", "coordinates": [[[...]]]},
  "attributes": {"pasture_type": "brachiaria", "area_note": "informado pelo produtor"},
  "source_type": "user"
}
```

`201 Created`

### GET `/properties/{propertyId}/elements`
Filtros: `category`, `validation_status`, `source_type`, `bbox`, `limit`, `cursor`.

### GET `/elements/{elementId}`
Detalhe do elemento.

### PATCH `/elements/{elementId}`
Atualiza atributos ou geometria.

### POST `/elements/{elementId}/validation`
Confirma/corrige/rejeita sugestão.

```json
{
  "status": "corrected",
  "corrected_category": "water_body",
  "comment": "É açude, não sombra."
}
```

`200 OK`

## Indicadores

### GET `/properties/{propertyId}/indicators`
Filtros: `type`, `target_type`, `target_id`, `from`, `to`, `limit`, `cursor`.

```json
{
  "data": [
    {
      "id": "uuid",
      "type": "ndvi_mean",
      "target_type": "productive_area",
      "target_id": "uuid",
      "value": 0.72,
      "unit": "ndvi",
      "period_start": "2026-11-01T00:00:00Z",
      "period_end": "2026-11-15T23:59:59Z",
      "method": "sentinel2_ndvi_l2a",
      "source": {"name": "Sentinel-2", "observed_at": "2026-11-10T13:20:00Z"}
    }
  ],
  "pagination": {"limit": 50, "next_cursor": null, "has_more": false}
}
```

### POST `/properties/{propertyId}/indicators/recalculate`
Dispara recálculo assíncrono. `202 Accepted`.

## Alertas

### GET `/properties/{propertyId}/alerts`
Filtros: `status`, `severity`, `type`, `from`, `to`, `limit`, `cursor`.

```json
{
  "data": [
    {
      "id": "uuid",
      "type": "vegetation_drop",
      "severity": "medium",
      "status": "open",
      "element_id": "uuid",
      "observed_at": "2026-11-20T00:00:00Z",
      "confidence": 0.68,
      "what": "Queda persistente de NDVI no talhão",
      "where": {"element_name": "Talhão 2"},
      "evidence": {"indicator": "ndvi_mean", "delta": -0.18},
      "recommended_check": "Inspecionar campo para avaliar manejo, praga ou estresse hídrico."
    }
  ],
  "pagination": {"limit": 20, "next_cursor": null, "has_more": false}
}
```

### PATCH `/alerts/{alertId}`
Atualiza status (`open`, `acknowledged`, `resolved`, `dismissed`) com comentário.

## Saúde e operação

Implementado no scaffold:

- `GET /health`: verificação básica do processo, com resposta `{"status":"ok"}`.

Planejado para evolução da operação:

- `GET /health/live`: processo ativo.
- `GET /health/ready`: banco, fila e dependências críticas.
- `GET /metrics`: métricas Prometheus (restrito por rede/auth).

## Referências

- [Modelo de dados](modelo-dados.md)
- [Segurança e LGPD](seguranca-lgpd.md)
- [Critérios de aceite](../quality/criterios-aceite.md)
