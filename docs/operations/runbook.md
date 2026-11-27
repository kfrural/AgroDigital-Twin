# Runbook

## Uso

Procedimentos para falhas comuns. Registrar incidente com horário, impacto, causa provável, mitigação e ação preventiva.

## 1. Sentinel com nuvem alta

**Sintoma:** cenas sem utilidade, NDVI/NDWI ausente ou com `cloud_cover_high`.

**Diagnóstico:**
1. Verificar metadados da cena e percentual de nuvem.
2. Conferir máscara de nuvem/sombra aplicada.
3. Verificar janela temporal disponível.

**Mitigação:**
- Selecionar cena alternativa mais próxima.
- Usar composição temporal quando implementada.
- Marcar indicador como indisponível com flag, sem inferir valor.

**Prevenção:** limiar de nuvem configurável por indicador; fallback por janela temporal.

## 2. Geometria inválida

**Sintoma:** erro 400/422 ao salvar perímetro/elemento.

**Diagnóstico:**
1. Validar com `ST_IsValidReason`.
2. Verificar SRID, auto-interseção, anéis não fechados, polígonos vazios.
3. Confirmar orientação e tipo geométrico esperado.

**Mitigação:**
- Rejeitar e orientar correção no mapa.
- Em importação, tentar `ST_MakeValid` apenas em cópia controlada e exigir revisão do usuário.
- Registrar transformação no audit log.

**Prevenção:** validação no frontend antes do submit; testes com geometrias reais.

## 3. Pipeline falho

**Sintoma:** job em `failed`, indicadores desatualizados, alertas sem evidência.

**Diagnóstico:**
1. Consultar `job_id`, logs e trace.
2. Identificar etapa: ingestão, recorte, processamento, persistência.
3. Verificar credenciais de fonte externa, espaço em disco, timeout.

**Mitigação:**
- Reexecutar job idempotente.
- Isolar fonte com falha e manter demais indicadores.
- Marcar resultados dependentes como `stale`.

**Prevenção:** retries com backoff, DLQ, alertas por taxa de falha, testes de integração de pipeline.

## 4. API down / degradada

**Sintoma:** 5xx, timeout, `/health/ready` falhando.

**Diagnóstico:**
1. Verificar pods/containers e logs da API.
2. Checar banco, Redis e MinIO.
3. Conferir migrations pendentes ou configuração inválida.

**Mitigação:**
- Reiniciar serviço com cuidado.
- Escalar réplicas se carga.
- Colocar modo somente leitura/degradação se necessário.

**Prevenção:** healthchecks, autoscaling, limites de recurso, smoke tests pós-deploy.

## 5. Backup/restore

**Sintoma:** necessidade de recuperação por falha, corrupção ou exclusão acidental.

**Diagnóstico:**
1. Identificar ponto de recuperação (RPO).
2. Selecionar backup consistente de PostGIS e objetos.

**Mitigação:**

```bash
# Exemplo: restore PostGIS (ajustar para ambiente)
pg_restore -h db -U agro -d agro --clean --if-exists /backups/agro.dump
```

- Restaurar buckets/objetos críticos.
- Validar integridade: contagem de propriedades, geometrias válidas, últimos jobs.

**Prevenção:** backup diário, teste de restore mensal, retenção documentada.

## 6. Dados externos desatualizados

**Sintoma:** `observed_at` antigo, fonte indisponível.

**Mitigação:** exibir selo "desatualizado", bloquear alertas críticos automáticos, registrar incidente de fonte.

## Referências

- [Monitoramento](monitoramento.md)
- [Configuração](configuracao.md)
- [Qualidade e rastreabilidade](../data/qualidade-rastreabilidade.md)
