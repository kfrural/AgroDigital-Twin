# Monitoramento

## Objetivos

- Detectar falhas de API, banco, fila e pipelines.
- Acompanhar desempenho de consultas e processamento.
- Garantir visibilidade sobre qualidade de dados e atualizações.

## Sinais essenciais

### Métricas

| Métrica | Alvo inicial | Alerta |
|---|---|---|
| Disponibilidade API | >= 99% homolog | 5xx > 2% por 5 min |
| Latência consulta simples | < 3s p95 (dados processados) | p95 > 3s por 10 min |
| Sucesso de pipeline | >= 95% execuções programadas | < 95% em janela diária |
| Tempo de processamento por propriedade | Medir baseline | > 2x baseline |
| Fila de jobs | Tendência estável | backlog crescente 30 min |
| Erros de geometria | < 5% cadastros | pico anormal |

### Logs

- Estruturados (JSON) com `request_id`, `property_id`, `job_id`, `user_id` quando aplicável.
- Sem segredos, tokens ou coordenadas sensíveis desnecessárias em logs públicos.
- Níveis: INFO para fluxo, WARN para degradação, ERROR para falha acionável.

### Traces

- Rastrear request API -> enfileiramento -> worker -> banco/storage.
- Propagar `trace_id`/`request_id`.

## Alertas operacionais

| Alerta | Condição | Severidade | Ação |
|---|---|---|---|
| API down | `/health/ready` falha | Alta | Ver runbook API down |
| Pipeline falho | falhas consecutivas > N | Alta | Ver runbook pipeline |
| Banco saturado | conexões/locks altos | Alta | Escalar/diagnosticar queries |
| Storage indisponível | erros S3/MinIO | Alta | Verificar credenciais/rede/disco |
| Fonte externa degradada | timeout/429/5xx | Média | Retry/backoff e marcar stale |

## Observabilidade de dados

- Monitorar idade da última observação por fonte.
- Monitorar percentual de cenas com nuvem alta.
- Monitorar quantidade de sugestões pendentes vs confirmadas.
- Monitorar indicadores com `quality_flags`.

## Dashboards mínimos

- **Produto:** cadastros concluídos, propriedades ativas, elementos por categoria.
- **API:** latência, erros, throughput, endpoints críticos.
- **Pipeline:** duração, sucesso, retries, backlog.
- **Dados:** frescor, cobertura por fonte, flags de qualidade.

## Referências

- [Runbook](runbook.md)
- [Qualidade e rastreabilidade](../data/qualidade-rastreabilidade.md)
- [Critérios de aceite](../quality/criterios-aceite.md)
