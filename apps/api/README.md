# AgroDigital Twin API

Backend mínimo em FastAPI para o scaffold do AgroDigital Twin.

## Estrutura

- `src/agrodigital`: aplicação, modelos, esquemas, serviços e rotas.
- `migrations`: migrações Alembic com PostGIS.
- `tests`: testes de geometria, classificação e healthcheck.

## Execução local

Requer PostgreSQL/PostGIS e MinIO em execução. O compose fica em `infra/`.

```bash
cp .env.example .env
make dev-up
make migrate
make seed
```

A API responde em `http://localhost:8000` e, através do nginx, em
`http://localhost:8080`.

## Verificação

```bash
make test
make lint
make typecheck
```

## Decisões

- Autenticação com `passlib[bcrypt]` e `pyjwt`.
- Geometrias armazenadas como `Geometry(Geometry, 4326)`.
- Área e perímetro calculados em UTM, nunca diretamente em graus.
