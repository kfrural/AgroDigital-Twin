# Simulação e Sensores Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar sensores virtuais e comparação de cenários sem exigir equipamento físico.

**Architecture:** Gerador de séries sintéticas com ruído, falhas e ausências alimenta um módulo de cenários; todo dado gerado é rotulado como simulado.

**Tech Stack:** Python, pandas, NumPy, FastAPI, React.

**Spec:** `docs/superpowers/specs/2026-11-27-agrodigital-twin-mvp-design.md`

## Global Constraints

- Dados simulados devem estar marcados como simulados em metadados e na interface.
- Nenhum modelo de produtividade sem calibração e validação.
- Nenhuma simulação deve ser apresentada como medição.

## Review Focus

- Série simulada com valor ausente: deve ser marcada como ausente.
- Cenário com parâmetro fora de faixa: deve ser rejeitado.

---

### Task 1: Sensores virtuais

**Files:**
- Create: `pipelines/sensors/__init__.py`, `pipelines/sensors/virtual.py`
- Create: `pipelines/tests/test_virtual_sensors.py`

**Interfaces:**
- Produces: `generate_series(seed: int, days: int) -> list[dict]` com `is_simulated=True`.

- [ ] **Step 1: Escrever teste de reprodutibilidade por seed**
- [ ] **Step 2: Rodar o teste e verificar que falha**
- [ ] **Step 3: Implementar gerador com ruído, falhas e valores ausentes**
- [ ] **Step 4: Rodar testes e commit com `Refs: AGD-033`**

### Task 2: Cenários

**Files:**
- Create: `apps/api/src/agrodigital/routers/scenarios.py`
- Create: `apps/web/src/components/ScenarioPanel.tsx`
- Create: `apps/api/tests/test_scenarios.py`

- [ ] **Step 1: Escrever teste de rejeição de parâmetro inválido**
- [ ] **Step 2: Rodar o teste e verificar que falha**
- [ ] **Step 3: Implementar comparação de cenários com limites documentados**
- [ ] **Step 4: Rodar verificação completa e commit com `Refs: AGD-034`**
