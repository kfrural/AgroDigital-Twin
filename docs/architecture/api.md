# API do MVP

## Convenções

- Base URL: `/api/v1`
- Formato: JSON; geometrias em GeoJSON (RFC 7946) no campo `geometry`.
- Datas: ISO 8601 UTC (`2026-11-27T12:00:00Z`).
- Autenticação: `Authorization: Bearer <jwt>`.
- IDs: UUID.
- Paginação: `limit`/`offset` nas listas implementadas; resposta em array simples.
- Layout de erro implementado: `{"detail": "..."}`; o envelope abaixo é o formato alvo para evolução futura.

Decisão adotada para AGD-051: `GET /properties` responde um array simples de `PropertyRead`, com `limit` (1 a 500, padrão 100) e `offset` (padrão 0), sem envelope `data`/`pagination`. Motivo: manter o contrato já consumido pela UI; a paginação por cursor permanece como evolução futura e não foi implementada nesta issue.

## Erros

Formato alvo (planejado, não implementado nesta issue):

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

Implementado em `GET /api/v1/properties`:

```http
GET /api/v1/properties?name=Sítio&municipality=Belo%20Horizonte&state=MG&limit=50&offset=0
```

A resposta é um array simples, ordenado por `created_at` decrescente, sem `data` e sem `pagination`. Cada item segue `PropertyRead`, com `id`, `owner_id`, `name`, `geometry` em GeoJSON, `area_ha`, `perimeter_m`, `municipality`, `state`, `fiscal_module_ha`, `size_class`, `activities`, `geometry_source`, `validation_status`, `created_at` e `inferences`.

O envelope com `data` e `pagination.next_cursor` apresentado nas seções de elementos, indicadores e alertas descreve o contrato alvo do MVP. Esses endpoints não passaram por alteração na AGD-051 e não devem ser lidos como contrato implementado nesta branch.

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

### POST `/auth/token`
Autentica usuário com corpo `application/x-www-form-urlencoded` (`username` recebe o e-mail; `password` a senha).

`200 OK`

```json
{ "access_token": "jwt", "token_type": "bearer" }
```

O cliente web envia esse token como `Authorization: Bearer <access_token>` nas chamadas autenticadas e o mantém em `sessionStorage` sob `agrodigital.token`.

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
  "activities": ["agricultura", "pecuaria"],
  "geometry_source": "user_drawing"
}
```

`201 Created`. A geometria é gravada em SRID 4326; área e perímetro são calculados no backend em projeção métrica UTM antes da conversão para hectares e metros.

```json
{
  "id": "uuid",
  "owner_id": "uuid",
  "name": "Sítio Boa Água",
  "geometry": {"type": "Polygon", "coordinates": [[[-44.1,-19.9],[-44.0,-19.9],[-44.0,-19.8],[-44.1,-19.8],[-44.1,-19.9]]]},
  "area_ha": 42.31,
  "perimeter_m": 2810.4,
  "municipality": "Município",
  "state": "MG",
  "fiscal_module_ha": 20.0,
  "size_class": "pequena",
  "activities": ["agricultura", "pecuaria"],
  "geometry_source": "user_drawing",
  "validation_status": "validated",
  "created_at": "2026-11-27T12:00:00Z",
  "inferences": []
}
```

### GET `/properties`
Lista apenas as propriedades de `owner_id`. Filtros implementados: `name`, `municipality` e `state` (busca parcial case-insensitive para os dois primeiros, UF exata em maiúsculas); `size_class` também é aceito. Paginação por `limit` e `offset`, em array simples.

### GET `/properties/{propertyId}`
Detalhe da propriedade por id, restrito a `owner_id`; fora do escopo autorizado responde `404`.

### PATCH `/properties/{propertyId}`
Atualiza metadados não geométricos (`name`, `municipality`, `state`, `activities`, `geometry_source`, `validation_status`) e preenche `updated_by`.

### PUT `/properties/{propertyId}/geometry`
Atualiza o perímetro com `Polygon` de ao menos três vértices. Recalcula área e perímetro em UTM e a classe quando há módulo fiscal; preserva município, UF e módulo fiscal e não cria novas inferências. Geometria inválida responde `422`.

### DELETE `/properties/{propertyId}`
Exclusão física da propriedade, restrita a `owner_id`; responde `204` sem corpo. A interface pede confirmação explícita antes da chamada.

### POST `/properties/{propertyId}/process`
Endpoint planejado para processamento inicial/reprocessamento; não implementado nesta issue.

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
