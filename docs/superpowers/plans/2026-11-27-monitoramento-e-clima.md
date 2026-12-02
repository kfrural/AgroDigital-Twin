# Monitoramento e Clima Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar histórico de vegetação, indicadores climáticos e alertas rastreáveis ao MVP.

**Architecture:** DAGs do Airflow atualizam séries temporais em Parquet; a API expõe indicadores agregados por área; o frontend mostra evolução e alertas sem transformar indicadores em diagnóstico.

**Tech Stack:** Python, Rasterio, GeoPandas, pandas, Airflow, FastAPI, React, MapLibre.

**Spec:** `docs/superpowers/specs/2026-11-27-agrodigital-twin-mvp-design.md`

## Global Constraints

- NDVI e NDWI são indicadores de observação; nunca afirmar produtividade ou diagnóstico sanitário.
- Toda série temporal registra origem, data, método e período.
- Sem alerta automático antes de validação com produtores.

## Review Focus

- Série com gaps: deve exibir ausência, nunca interpolar como medição.
- Estação sem dados: deve sinalizar fonte indisponível.
- Alerta sem evidência: deve ser rejeitado.

---

### Task 1: Séries temporais de vegetação

**Files:**
- Create: `pipelines/dags/update_vegetation_history.py`
- Create: `apps/api/src/agrodigital/routers/indicators.py`
- Create: `pipelines/tests/test_history.py`

**Interfaces:**
- Consumes: recortes COG e polígonos de talhões do MVP.
- Produces: `GET /properties/{id}/indicators?type=ndvi&from=&to=`.

- [ ] **Step 1: Escrever teste de série com gap**

```python
def test_history_keeps_missing_periods_as_null():
    series = build_series([("2026-01-01", None), ("2026-01-08", 0.42)])
    assert series[0]["value"] is None
```

- [ ] **Step 2: Rodar o teste e verificar que falha**
- [ ] **Step 3: Implementar DAG e endpoint preservando nulos**
- [ ] **Step 4: Rodar lint, tipagem e testes**
- [ ] **Step 5: Commit com `Refs: AGD-026`**

### Task 2: Indicadores climáticos

**Files:**
- Create: `pipelines/geo/climate.py`
- Create: `pipelines/dags/update_climate.py`
- Create: `pipelines/tests/test_climate.py`

**Interfaces:**
- Consumes: INMET e NASA POWER.
- Produces: acumulado de chuva, dias secos consecutivos, anomalia e ETo quando houver variáveis.

- [ ] **Step 1: Escrever teste de dias secos e anomalia**
- [ ] **Step 2: Rodar o teste e verificar que falha**
- [ ] **Step 3: Implementar cálculo com método e limitações explícitos**
- [ ] **Step 4: Rodar testes e commit com `Refs: AGD-027`**

### Task 3: Alertas com evidência

**Files:**
- Modify: `apps/api/src/agrodigital/routers/alerts.py`
- Modify: `apps/web/src/components/Dashboard.tsx`
- Create: `apps/api/tests/test_alerts.py`

- [ ] **Step 1: Escrever teste de payload completo do alerta**
- [ ] **Step 2: Rodar o teste e verificar que falha**
- [ ] **Step 3: Implementar regra e exibição do alerta**
- [ ] **Step 4: Rodar verificação completa e commit com `Refs: AGD-028`**
