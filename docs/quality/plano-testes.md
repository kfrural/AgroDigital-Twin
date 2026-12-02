# Plano de testes

## Objetivo

Definir estratégia de testes para o MVP, cobrindo funcionalidade, geoespacial, dados, segurança e desempenho.

## Níveis de teste

| Nível | Escopo | Ferramentas sugeridas | Responsável |
|---|---|---|---|
| Unitário | Funções de cálculo, validação, regras | pytest, vitest | Dev |
| Integração | API + PostGIS + fila + storage | pytest + docker compose | Dev/QA |
| E2E | Fluxos de usuário no mapa | Playwright | QA/Dev |
| Geoespacial | Geometrias, SRID, área, interseções | pytest + PostGIS | Dev dados |
| Pipeline | Ingestão, recorte, indicadores | pytest + fixtures raster | Dev dados |
| Segurança | AuthZ, input, segredos, dependências | testes auth + SAST/scan | Dev/Sec |
| Desempenho | Consultas e processamento | k6/Locust + métricas | DevOps/Dev |

## Casos críticos do MVP

| ID | Caso | Resultado esperado |
|---|---|---|
| T-01 | Desenhar perímetro válido | Geometria salva, área/perímetro calculados |
| T-02 | Geometria auto-intersectada | Erro de validação com detalhe |
| T-03 | Identificação municipal | Município/UF preenchidos por interseção |
| T-04 | Classificação territorial | Classe de referência calculada com módulo fiscal |
| T-05 | Processamento inicial | Job enfileirado e status consultável |
| T-06 | Sugestão automática | Item aparece como `pending_confirmation` com fonte/data |
| T-07 | Validação de sugestão | Estado muda para confirmado/corrigido/rejeitado com auditoria |
| T-08 | Cadastro de elemento | Polígono/linha/ponto salvo com categoria e atributos |
| T-09 | Listagem paginada | Cursor funciona sem duplicar/perder itens |
| T-10 | RBAC | Usuário sem permissão recebe 403 |

## Testes geoespaciais

- SRID incorreto rejeitado.
- Área calculada em hectares com tolerância definida.
- `ST_IsValid` em geometrias persistidas.
- Interseção município/propriedade com fixtures IBGE.
- Elementos fora do perímetro: regra explícita (rejeitar ou alertar).

Decisão adotada para este scaffold: rejeitar elementos internos cuja geometria fique totalmente fora do perímetro da propriedade, porque evita inconsistência topológica no inventário.

## Testes de dados

- Cena com nuvem alta gera flag e não produz indicador inválido.
- Reprocessamento idempotente não duplica indicadores.
- Falha de fonte externa gera estado degradado rastreável.
- Metadados de fonte/licença presentes em derivados.

## Testes de desempenho

| Cenário | Meta inicial |
|---|---|
| Consulta simples de propriedade/indicadores processados | < 3s p95 em homolog |
| Carga de mapa com camadas básicas | < 5s p95 em homolog (scaffold) |
| Pipeline por propriedade pequena | Baseline medido e versionado |

## Critérios de entrada/saída

- **Entrada:** ambiente Docker funcional, seed de referência, fixtures.
- **Saída MVP:** casos T-01 a T-10 passando; sem falhas críticas abertas; métricas de aceite registradas.

## Evidências

- Relatórios de teste em CI.
- Capturas Playwright para fluxos críticos.
- Logs de jobs e amostras de payload API.
- Relatório de validação de piloto.

## Referências

- [Critérios de aceite](criterios-aceite.md)
- [Validação científica](validacao-cientifica.md)
- [API](../architecture/api.md)
