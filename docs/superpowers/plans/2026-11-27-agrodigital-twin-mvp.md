# AgroDigital Twin MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar o fluxo do MVP no qual um produtor desenha a propriedade, recebe sugestões rastreáveis do território, corrige o que for necessário e passa a ter um painel útil da propriedade.

**Architecture:** Web responsiva (React + MapLibre) consome uma API FastAPI que guarda geometrias em PostGIS e delega recorte/índices a pipelines Python/Airflow. As regras de domínio ficam em serviços; os routers apenas expõem HTTP. O scaffold inicial já materializa arquivos das Tasks 1 a 6; o executor deve conferir cada contrato e completar os testes pendentes antes de considerar a task pronta.

**Tech Stack:** Python 3.10+, FastAPI, SQLAlchemy 2, GeoAlchemy2, Alembic, Shapely, pyproj, Rasterio, GeoPandas, Airflow, PostgreSQL/PostGIS, MinIO, React 18, TypeScript, Vite, MapLibre, Vitest, Docker Compose, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-11-27-agrodigital-twin-mvp-design.md`

## Global Constraints

- Geometrias são armazenadas em SRID 4326; área e perímetro são calculados em UTM antes de virar hectares.
- Classificação fiscal: pequena até 4 módulos, média acima de 4 até 15, grande acima de 15; uso informativo, nunca enquadramento de agricultor familiar.
- Toda sugestão expõe classe, geometria, origem, data da observação, método, confiança quando aplicável e estado de validação.
- NDVI e NDWI são indicadores de observação; não afirmar produtividade, sanidade ou diagnóstico.
- Sem segredos ou dados reais de produtores no repositório; apenas placeholders em `.env.example`.
- Sem comentários no código, a menos que o usuário peça.
- Nenhum commit ou push direto na `main`; integração em `developer`; convenção `tipo(escopo): assunto no imperativo` com `Refs: AGD-###`.
- Critérios de planejamento: 90% de conclusão do cadastro, 95% de geometrias válidas, 95% de pipelines concluídos, consulta simples < 3 s em homologação.

## Review Focus

- Polígono inválido, com menos de três vértices ou fora de −180/−90..180/90: deve ser rejeitado antes de qualquer cálculo — teste em Task 2.
- Área de uma propriedade em latitude negativa: deve usar UTM do hemisfério sul e converter m² para hectares — teste em Task 2.
- Município sem módulo fiscal cadastrado: deve retornar erro explícito, nunca classificar arbitrariamente — teste em Task 3.
- Raster com NaN ou máscara de nuvem: índices não devem produzir número infinito ou pseudo-sinal — teste em Task 5.
- Requisição de propriedade de outro usuário: deve retornar 404 ou 403, nunca o polígono — teste em Task 3.

---

### Task 1: Ambiente local reprodutível

**Files:**
- Create: `infra/docker-compose.yml`
- Create: `infra/api/Dockerfile`, `infra/worker/Dockerfile`, `infra/web/Dockerfile`, `infra/nginx/nginx.conf`
- Create: `.env.example`, `Makefile`, `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: nada.
- Produces: `make dev-up`, `make dev-down`, `make test`, `make lint`, `make typecheck`, `make migrate`, `make seed`; serviços `db`, `minio`, `api`, `worker`, `web`, `nginx`.

- [ ] **Step 1: Validar o compose**

Run: `docker compose -f infra/docker-compose.yml config -q`
Expected: sem erros; seis serviços declarados; nenhum segredo real no arquivo.

- [ ] **Step 2: Validar variáveis de ambiente**

Run: `python3 -c "import pathlib,re; e=pathlib.Path('.env.example').read_text(); c=pathlib.Path('infra/docker-compose.yml').read_text(); print(sorted(set(re.findall(r'\\$\\{([A-Z_]+)', c)) - set(re.findall(r'^([A-Z_]+)=', e, re.M))))"`
Expected: lista vazia.

- [ ] **Step 3: Validar CI**

Run: `python3 -c "import yaml; d=yaml.safe_load(open('.github/workflows/ci.yml')); print(sorted(d['jobs']))"`
Expected: jobs de backend, web e docs presentes; nenhum job faz deploy automático em produção.

- [ ] **Step 4: Commit**

```bash
git add infra .env.example Makefile .github/workflows/ci.yml
git commit -m "chore(infra): provisionar ambiente local e CI do MVP"
```

### Task 2: Domínio de geometria e classificação fiscal

**Files:**
- Create: `apps/api/src/agrodigital/services/geometry.py`
- Create: `apps/api/src/agrodigital/services/classification.py`
- Create: `apps/api/tests/conftest.py`, `apps/api/tests/test_geometry.py`

**Interfaces:**
- Consumes: GeoJSON mapping ou `BaseGeometry` em EPSG:4326.
- Produces: `validate_polygon(value) -> Polygon`, `area_hectares(value) -> float`, `perimeter_meters(value) -> float`, `utm_epsg(longitude, latitude) -> int`, `classify_fiscal_module(area_ha: float, modulo_fiscal: float) -> str` (`"pequena" | "media" | "grande"`).

- [ ] **Step 1: Escrever testes de rejeição de geometria inválida**

```python
def test_validate_polygon_rejects_invalid_geometry(bowtie_wgs84):
    with pytest.raises(ValueError, match="topologically valid"):
        validate_polygon(bowtie_wgs84)

def test_validate_polygon_rejects_non_polygon():
    with pytest.raises(ValueError, match="must be a Polygon"):
        validate_polygon(Point(0.0, 0.0))
```

- [ ] **Step 2: Escrever teste de área e perímetro em UTM sul**

```python
def test_area_hectares_known_value(square_wgs84):
    assert math.isclose(area_hectares(square_wgs84), 123.1, rel_tol=0.02)

def test_perimeter_meters_known_value(square_wgs84):
    assert math.isclose(perimeter_meters(square_wgs84), 4438.0, rel_tol=0.02)
```

- [ ] **Step 3: Escrever teste dos limites de módulo fiscal**

```python
@pytest.mark.parametrize(("area_ha", "modulo_fiscal", "expected"), [
    (80.0, 20.0, "pequena"),
    (80.01, 20.0, "media"),
    (300.0, 20.0, "media"),
    (300.01, 20.0, "grande"),
])
def test_classify_fiscal_module_boundaries(area_ha, modulo_fiscal, expected):
    assert classify_fiscal_module(area_ha, modulo_fiscal) == expected
```

- [ ] **Step 4: Rodar os testes e verificar que falham**

Run: `cd apps/api && python -m pytest tests/test_geometry.py -v`
Expected: FAIL por funções ausentes.

- [ ] **Step 5: Implementar as funções com as assinaturas da Interfaces**

`validate_polygon` rejeita vazio, não-Polygon, topologia inválida, área não positiva e coordenadas fora dos limites. `utm_epsg` escolhe 326xx no norte e 327xx no sul. `area_hectares` e `perimeter_meters` transformam para UTM antes de medir.

- [ ] **Step 6: Rodar os testes e verificar que passam**

Run: `cd apps/api && python -m pytest tests/test_geometry.py -v`
Expected: 7 testes PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/agrodigital/services apps/api/tests
git commit -m "feat(geo): validar poligono e calcular area em hectares"
```

### Task 3: Propriedades, autenticação e isolamento

**Files:**
- Create: `apps/api/src/agrodigital/models.py`, `schemas.py`, `db.py`, `security.py`
- Create: `apps/api/src/agrodigital/routers/auth.py`, `properties.py`, `health.py`
- Create: `apps/api/migrations/versions/0001_initial.py`
- Create: `apps/api/tests/test_properties.py`
- Modify: `apps/api/src/agrodigital/main.py`

**Interfaces:**
- Consumes: `validate_polygon`, `area_hectares`, `perimeter_meters` da Task 2; `classify_fiscal_module`.
- Produces: `POST /auth/register`, `POST /auth/login`, `GET /health`, `POST /properties`, `GET /properties`, `GET /properties/{id}`; dependência `get_current_user`.

- [ ] **Step 1: Escrever teste de isolamento entre usuários**

```python
def test_property_of_another_user_is_not_visible(client, other_user_token, property_id):
    response = client.get(
        f"/properties/{property_id}",
        headers={"Authorization": f"Bearer {other_user_token}"},
    )
    assert response.status_code in (403, 404)
    assert "coordinates" not in response.text
```

- [ ] **Step 2: Escrever teste de módulo fiscal ausente**

```python
def test_property_without_fiscal_module_returns_explicit_error(client, token, geometry):
    response = client.post(
        "/properties",
        json={"name": "Fazenda Teste", "geometry": geometry, "activities": ["pecuaria"]},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 422
    assert response.json()["detail"] == "modulo_fiscal_nao_disponivel"
```

- [ ] **Step 3: Rodar os testes e verificar que falham**

Run: `cd apps/api && python -m pytest tests/test_properties.py -v`
Expected: FAIL por rotas ou dependência ausentes.

- [ ] **Step 4: Implementar modelos, migração, schemas, segurança e routers**

`Property` guarda `geometry` com SRID 4326 e os valores calculados; `get_current_user` decodifica JWT; cada consulta filtra por `owner_id`. A classificação fiscal depende de tabela de módulos por município e falha explicitamente quando não há registro.

- [ ] **Step 5: Rodar os testes e verificar que passam**

Run: `cd apps/api && python -m pytest tests/test_properties.py tests/test_health.py -v`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src apps/api/migrations apps/api/tests
git commit -m "feat(api): cadastrar propriedades com isolamento por usuario"
```

### Task 4: Mapa e desenho do perímetro

**Files:**
- Create: `apps/web/src/components/MapCanvas.tsx`, `PropertyForm.tsx`
- Create: `apps/web/src/pages/PropertyPage.tsx`, `HomePage.tsx`, `LoginPage.tsx`
- Create: `apps/web/src/hooks/useProperties.ts`, `src/lib/api.ts`, `src/lib/mapConfig.ts`
- Modify: `apps/web/src/App.tsx`, `apps/web/src/App.test.tsx`

**Interfaces:**
- Consumes: `POST /auth/login`, `POST /properties`, `GET /properties` da Task 3.
- Produces: `MapCanvas({initialGeometry?: GeoJSONGeometry, onGeometryChange: (geometry: GeoJSONGeometry) => void})`; `PropertyForm({geometry, onSubmit})`.

- [ ] **Step 1: Escrever teste de renderização e submissão**

```tsx
it("envia o poligono desenhado ao cadastrar a propriedade", async () => {
  render(<PropertyPage />);
  fireEvent.click(screen.getByRole("button", { name: /salvar propriedade/i }));
  await waitFor(() => expect(mockCreateProperty).toHaveBeenCalledTimes(1));
});
```

- [ ] **Step 2: Rodar o teste e verificar que falha**

Run: `npm --prefix apps/web test -- --run`
Expected: FAIL por componente ausente ou mock não implementado.

- [ ] **Step 3: Implementar o mapa e o formulário**

`MapCanvas` acumula cliques em vértices, fecha o polígono com pelo menos três pontos e devolve GeoJSON em EPSG:4326. `PropertyForm` envia nome, atividades e geometria; exibe área e perímetro devolvidos pela API antes de salvar.

- [ ] **Step 4: Rodar lint, tipagem, teste e build**

Run: `npm --prefix apps/web run lint && npm --prefix apps/web run typecheck && npm --prefix apps/web test -- --run && npm --prefix apps/web run build`
Expected: todos PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(web): desenhar perimeter e cadastrar propriedade"
```

### Task 5: Interpretação inicial com rastreabilidade

**Files:**
- Create: `pipelines/geo/indices.py`, `clipping.py`, `validation.py`
- Create: `pipelines/dags/ingest_sentinel.py`, `compute_indicators.py`
- Create: `apps/api/src/agrodigital/routers/elements.py`, `indicators.py`
- Create: `apps/web/src/components/SuggestionReview.tsx`
- Create: `pipelines/tests/test_indices.py`, `pipelines/tests/test_validation.py`

**Interfaces:**
- Consumes: geometria da propriedade; rasters Sentinel-2 em COG no MinIO.
- Produces: `ndvi(red, nir) -> np.ndarray`, `ndwi(green, nir) -> np.ndarray`, `clip_raster_by_geometry(...)`, `GET /properties/{id}/elements`, `PATCH /elements/{id}/validation`, `GET /properties/{id}/indicators`.

- [ ] **Step 1: Escrever teste de índice com NaN e nuvem**

```python
def test_ndvi_masks_invalid_values():
    red = np.array([0.1, np.nan, 0.2], dtype="float32")
    nir = np.array([0.5, 0.5, 0.2], dtype="float32")
    result = ndvi(red, nir)
    assert np.isnan(result[1])
    assert np.isfinite(result[0])
```

- [ ] **Step 2: Escrever teste de esquema de sugestão**

```python
def test_suggestion_has_provenance_fields():
    suggestion = build_suggestion(polygon, [0.1], "2026-11-01", "ndvi")
    for field in ("geometry", "source", "observed_at", "method", "validation_status"):
        assert field in suggestion
```

- [ ] **Step 3: Rodar os testes e verificar que falham**

Run: `PYTHONPATH=pipelines python -m pytest pipelines/tests -v`
Expected: FAIL por funções ausentes.

- [ ] **Step 4: Implementar recorte, índices, DAGs e endpoints de sugestão**

Índices operam com máscara de nuvem/NaN. Cada sugestão gravada inclui os cinco campos do teste. A validação do produtor atualiza `validation_status` sem apagar a sugestão original.

- [ ] **Step 5: Rodar os testes e verificar que passam**

Run: `PYTHONPATH=pipelines python -m pytest pipelines/tests -v`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add pipelines apps/api/src/agrodigital/routers apps/web/src/components/SuggestionReview.tsx
git commit -m "feat(data): gerar sugestoes rastreaveis a partir de indice espectral"
```

### Task 6: Painel inicial e alertas

**Files:**
- Create: `apps/api/src/agrodigital/routers/alerts.py`
- Create: `apps/api/tests/test_alerts.py`
- Modify: `apps/web/src/components/Dashboard.tsx`, `LayerPanel.tsx`, `apps/web/src/pages/PropertyPage.tsx`

**Interfaces:**
- Consumes: `GET /properties/{id}`, `GET /properties/{id}/indicators`, `GET /properties/{id}/elements`.
- Produces: `GET /properties/{id}/alerts`; card de alerta com observação, local, origem, data, confiança, motivo e verificação sugerida.

- [ ] **Step 1: Escrever teste de contrato do alerta**

```python
def test_alert_payload_explains_evidence(client, token, alert_id):
    response = client.get(f"/properties/1/alerts/{alert_id}", headers={"Authorization": f"Bearer {token}"})
    body = response.json()
    assert response.status_code == 200
    for field in ("observed", "where", "source", "observed_at", "why_it_matters", "suggested_check"):
        assert field in body
```

- [ ] **Step 2: Rodar o teste e verificar que falha**

Run: `cd apps/api && python -m pytest tests/test_alerts.py -v`
Expected: FAIL por rota ausente.

- [ ] **Step 3: Implementar rota e painel**

A rota busca alertas da propriedade com filtro por owner. O painel exibe área, quantidade de elementos, atividades, alertas e último indicador climático, sem transformar indicador em diagnóstico.

- [ ] **Step 4: Rodar verificação completa**

Run: `make lint && make typecheck && make test && docker compose -f infra/docker-compose.yml config -q && npm --prefix apps/web run build`
Expected: todos PASS; caso alguma dependência não esteja instalada, declarar explicitamente o que não foi verificado.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src apps/api/tests apps/web
git commit -m "feat(web): exibir painel da propriedade e alertas rastreaveis"
```

## Próximos planos

- `2026-11-27-monitoramento-e-clima.md` — V2: histórico de vegetação, clima, relevo e alertas.
- `2026-11-27-simulacao-e-sensores.md` — V3: sensores virtuais, balanço hídrico e cenários.
- `2026-11-27-piloto-mg.md` — validação em propriedades reais de Minas Gerais.
