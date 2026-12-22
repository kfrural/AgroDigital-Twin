# Plano — Observação, auditoria, risco, RAG e dashboard logado (AGD-074..079)

Data: 2026-12-22  
Escopo: AGD-074, AGD-075, AGD-076, AGD-077, AGD-078, AGD-079, AGD-027, AGD-028.

## Contexto e limites

Todas as saídas são de observação ou apoio à decisão. Nenhuma sugestão, alerta,
índice espectral, previsão do tempo, auditoria CAR, indicador de risco ou
estimativa de safra constitui diagnóstico agronômico, laudo, garantia de
produtividade, recomendação de plantio ou confirmação de regularização ambiental.
Todo dado criado mantém origem, data, método, confiança quando aplicável,
`validation_status`, rastreabilidade (`created_by`, `created_at`) e isolamento
por `owner_id` / `property_id` do usuário autenticado.

Decisão adotada para este scaffold: auditoria CAR, risco e RAG usam apenas
geometrias declaradas, inventário validado, sinais observados na plataforma e
corpus versionado local (BM25), sem fontes externas inventadas, LLM externo ou
pgvector. Justificativa: evitar afirmações não verificáveis e manter o MVP
explicável e auditável.

## Etapas implementadas

1. **AGD-074 — Auditoria observacional do CAR**
   - `car_audit.py` reescrito com divergências, evidências, metodologia,
     `disclaimer`, validação de geometria (422) e isolamento.
   - Rotas registradas em `main.py`: `POST /car-audit`,
     `GET /car-audit/report`, `GET /car-audit/methodology`,
     `GET /car-audit/divergences`.

2. **AGD-076 — Risco climático e cadastral observacional**
   - `CreditRiskService`, router e schemas com score, fatores, fontes, lacunas,
     confiança e disclaimer; `GET /evaluate`, `GET /methodology`.

3. **AGD-077 — Consulta documental local (RAG)**
   - `RagService` com BM25 sobre `knowledge_base.json` versionado, citações,
     contexto da propriedade e isolamento de `property_id`;
     `POST /rag/query`, `GET /rag/documents`.

4. **AGD-027 / AGD-028 — Série NDVI e previsão do tempo**
   - `POST /properties/{property_id}/ndvi/timeseries` com série observada,
     qualidade e cobertura de nuvem.
   - `GET /properties/{property_id}/climate/forecast` via Open-Meteo
     (ECMWF/ICON), com `available`, `source`, `method`, `generated_at`,
     `days` e `disclaimer`; indisponibilidade degradada sem inventar valores.
   - Componentes `NdviTimeSeriesChart` (SVG + tabela acessível) e
     `WeatherForecastStrip` integrados à página de observações.

5. **AGD-075 — Estimativa de safra sem fabricação de modelo**
   - Removido modelo dummy treinado em ruído aleatório.
   - `CropPredictionService` carrega somente modelo persistido com metadados
     compatíveis (`model_version`, `trained_at`, `residual_std`, métricas,
     `feature_names`, origem dos dados); sem artefato válido retorna `503`
     com orientação e disclaimer.
   - Intervalos e percentis calculados a partir do desvio padrão dos resíduos
     de validação persistido no treino, não de constante fixa.
   - `GET .../crop-prediction/model-info` reporta estado real (`available`).
   - UI `CropPredictionPanel` na aba "Estimativa de safra": não exibe números
     sem modelo treinado com histórico validado.

6. **AGD-078 / AGD-079 — Área logada**
   - `GET /dashboard/summary`: KPIs agregados apenas das propriedades do
     usuário autenticado, com disclaimer.
   - `DashboardHero` com área sob gestão, alertas abertos, último NDVI e
     elementos mapeados.
   - `AppShell`: toggle claro/escuro persistido em `localStorage`
     (`agrodigital_theme`), barra recolhida com hambúrguer à direita.
   - `ObservabilityPanel`: abas Auditoria CAR, Risco climático e cadastral,
     Estimativa de safra e Consulta técnica, com citações e rastreabilidade.
   - CSS do painel minimalista e tema escuro em `app.css`, sem cores vibrantes.

## Verificação

- Backend: `make lint`, `make typecheck`, `make test` e suíte de integração
  com `DATABASE_URL` local (incluindo isolamento, 422 e 503).
- Frontend: `npm --prefix apps/web run lint`, `typecheck`, `test -- --run`,
  `build`.
- Compose: `docker compose --env-file .env -f infra/docker-compose.yml config -q`.
- Reconstrução da imagem `api` para incluir `joblib` e `scikit-learn`.
