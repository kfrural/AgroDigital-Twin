# Segurança e LGPD

## Princípios

- Segurança por concepção: controle de acesso, auditoria e minimização desde o MVP.
- Privacidade por padrão: dados de propriedade são privados por padrão.
- Rastreabilidade: distinguir dado declarado, dado público e dado produzido por modelo.

## Ameaças principais

| Ameaça | Impacto | Mitigação |
|---|---|---|
| Acesso indevido a propriedade | Exposição de localização/produção | RBAC por organização/propriedade, testes de autorização |
| Vazamento de coordenadas/infraestrutura | Risco estratégico ao produtor | Criptografia, logs sem dados sensíveis, controle de exportação |
| Alteração indevida de geometria | Dados operacionais incorretos | Auditoria append-only, versionamento, permissões |
| Injeção/arquivos maliciosos | Comprometimento de API/worker | Validação de input, limites de upload, sandbox de processamento |
| Dependência externa indisponível | Falha de atualização | Filas, retry/backoff, degradação graciosa |

## Controles técnicos

| Controle | Implementação mínima |
|---|---|
| Autenticação | OIDC/JWT, expiração curta, refresh controlado |
| Autorização | RBAC por organização e propriedade; menor privilégio |
| Criptografia | TLS em trânsito; criptografia em repouso no banco/objeto |
| Segredos | Variáveis de ambiente/secret manager; nunca em git |
| Auditoria | `audit_log` para criação/edição/exclusão/validação/compartilhamento |
| Backup | Backup diário PostGIS + objetos críticos; teste de restauração |
| Validação | Schemas de entrada, validação geométrica, limites de payload |
| Observabilidade | Logs estruturados, métricas, alertas de segurança/erros |

## LGPD

Decisão adotada para este scaffold: tratar a plataforma como operadora de dados sob contrato com produtores/organizações controladoras, porque o modelo comercial definitivo não está na proposta.

### Bases e práticas

- **Transparência:** informar finalidade de cadastro, localização, imagens e indicadores.
- **Minimização:** coletar apenas dados necessários ao MVP.
- **Consentimento/contrato:** registrar base legal aplicável por fluxo (cadastro, compartilhamento, suporte).
- **Direitos do titular:** acesso, correção, exportação, exclusão/anonimização quando aplicável.
- **Retenção:** definir prazos por tipo de dado; manter auditoria mínima necessária.
- **Compartilhamento:** explícito, por propriedade, com papel e revogação.

### Classificação de dados

| Tipo | Exemplos | Tratamento |
|---|---|---|
| Conta | nome, e-mail | Protegido, acesso restrito |
| Contato comercial | nome, e-mail, telefone/WhatsApp de `prospects` | Base: consentimento registrado em `consent_at`; finalidade: retorno sobre acesso ao produto; prazo de retenção a definir |
| Propriedade | perímetro, município, área | Sensível operacionalmente; privado por padrão |
| Operacional | talhões, manejo, recursos | Privado; compartilhamento autorizado |
| Público/externo | IBGE, MapBiomas, Sentinel | Rastrear licença e atribuição |
| Derivado | NDVI, alertas, sugestões | Rastrear método, confiança e versão |

Decisão adotada para este scaffold: o pré-registro da landing registra consentimento explícito em `prospects.consent_at` e não cria `User` nem sessão. Prazo de retenção e canal de contato ficam pendentes de definição; nenhuma mensagem automática é enviada pelo sistema.

## Limites de responsabilidade

- A plataforma não substitui documentos oficiais, CAR, certificação fundiária, licenciamento ambiental ou laudos técnicos.
- Recomendações são apoio à decisão e devem indicar confiança e necessidade de verificação em campo.
- Dados simulados/sensores virtuais devem ser rotulados como simulados.

## Checklist de release

- [ ] Autorização testada por papel e por propriedade.
- [ ] Segredos fora do repositório.
- [ ] Backups e restauração validados.
- [ ] Logs sem PII desnecessária.
- [ ] Política de retenção configurada.
- [ ] Fluxo de exportação/exclusão de dados documentado.

## Referências

- [API](api.md)
- [Runbook](../operations/runbook.md)
- [Qualidade e rastreabilidade](../data/qualidade-rastreabilidade.md)
