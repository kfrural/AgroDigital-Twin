# Deploy

## Ambientes

| Ambiente | Objetivo | Dados | Acesso | Critério de promoção |
|---|---|---|---|---|
| dev | Desenvolvimento integrado | Sintéticos/seed | Time técnico | Testes locais e lint passando |
| homolog | Validação funcional/técnica | Amostra controlada, anonimizável | Time + pilotos autorizados | Critérios de aceite e smoke tests |
| prod | Operação real | Dados reais | Usuários autorizados | Aprovação, backup, monitoramento ativo |

## Pipeline CI/CD (proposto)

Decisão adotada para este scaffold: GitHub Actions com promoção manual para homolog/prod, porque a proposta cita CI e ambientes separados, mas não define ferramenta de CD.

```text
PR -> developer -> lint + testes + build + scan
  -> merge em developer -> deploy dev
  -> PR developer -> main -> tag/release candidate -> deploy homolog (manual approval)
  -> release -> deploy prod (manual approval)
```

### Etapas mínimas

1. **Lint/format:** frontend e backend.
2. **Testes:** unitários e integração (PostGIS em serviço).
3. **Build:** imagens Docker versionadas.
4. **Segurança:** scan de dependências e imagem.
5. **Migrações:** aplicar em staging antes de prod.
6. **Smoke tests:** health, login, criação de propriedade, mapa.

## Estratégia de deploy

- **Banco:** migrations forward-only; backup antes de mudança estrutural.
- **API/Frontend:** rolling ou blue/green conforme infraestrutura.
- **Workers:** drenar fila ou manter compatibilidade de mensagem.
- **Rollback:** voltar imagem anterior; migrations destrutivas exigem plano específico.

## Checklist pré-produção

- [ ] Variáveis de ambiente e segredos configurados.
- [ ] TLS ativo.
- [ ] Backups automáticos testados.
- [ ] Monitoramento e alertas ativos.
- [ ] Limites de rate/upload configurados.
- [ ] Rastreabilidade de fontes habilitada.
- [ ] Acesso RBAC revisado.

## Artefatos

| Artefato | Versão | Destino |
|---|---|---|
| Imagem API | `git sha`/`semver` | registry |
| Imagem frontend | `git sha`/`semver` | registry |
| Imagem worker | `git sha`/`semver` | registry |
| Migrações | versão Alembic | db |
| Pipelines/modelos | `processing_version` | objeto/registry |

## Referências

- [Configuração](configuracao.md)
- [Monitoramento](monitoramento.md)
- [Runbook](runbook.md)
