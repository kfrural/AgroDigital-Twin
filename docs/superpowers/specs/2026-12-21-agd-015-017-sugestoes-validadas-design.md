# Sugestões territoriais rastreáveis e validadas

- **Status:** aprovado por delegação explícita do usuário em 2026-12-21 ("pode seguir com sua recomendação").
- **Issues:** AGD-011, AGD-013, AGD-014, AGD-015, AGD-016, AGD-017; sincronização de AGD-043 e AGD-047.

## Intenção

Fechar o diferencial do MVP descrito na proposta: depois de salvar o perímetro, o sistema deve apresentar sugestões de vegetação, água e construções com origem, data, método, confiança quando aplicável e estado de validação, permitindo que o produtor confirme, corrija, edite a geometria ou rejeite cada sugestão. Hoje a API já calcula NDVI/NDWI e já possui revisão para município, UF e módulo fiscal, mas não gera sugestões a partir de feições territoriais nem persiste uma decisão de validação controlada.

## Objetivos

- Gerar sugestões de elementos a partir do snapshot de terreno já usado pelo mapa, sem introduzir Spark, Sedona, STAC real ou modelos de IA complexos.
- Recortar toda sugestão pelo perímetro da propriedade antes de persistir.
- Tornar o reprocessamento idempotente: sugestões pendentes são atualizadas, decisões já tomadas não são sobrescritas.
- Substituir a escrita livre de `validation_status` por uma transição controlada, com autor e data da decisão.
- Expor as sugestões no mapa e permitir correção de classe, nome e geometria na interface existente.
- Sincronizar AGD-043 e AGD-047, que já têm código pronto mas cartão e issue em aberto.

## Não objetivos

- Não afirmar que uma sugestão é laudo, CAR, regularização ambiental, diagnóstico sanitário ou produtividade garantida.
- Não implementar Mapa 3D, financeiro, estoque, máquinas, VRT, aplicativo móvel, sensores ou fila offline; esses módulos são ilustrados na vitrine e pertencem a fases posteriores.
- Não treinar modelos probabilísticos novos nem substituir as heurísticas de índices e feições cartográficas.
- Não criar endpoints de clima, alertas automáticos ou painel executivo multi-fazenda nesta entrega.

## Restrições

- SRID 4326 para geometrias; cálculo métrico em UTM antes de hectares.
- Geometria inválida ou fora do perímetro retorna 422 ou é descartada com `quality_flags`, nunca 500.
- Toda entidade criada registra `created_by`, `created_at` e `source_id` quando aplicável.
- Toda consulta de usuário filtra por `owner_id`/`property_id` autenticado.
- Toda sugestão registra classe, geometria, fonte, data da observação, método, confiança declarada e estado de validação.
- Dados simulados são rotulados como simulados na fonte, no método e nos atributos.
- Sem comentários no código e sem credenciais versionadas.
- Branch por issue a partir de `developer`; cartão em `Em Andamento` antes de editar; sem push e sem PR sem pedido.

## Abordagens consideradas

| Abordagem | Vantagem | Descarte |
|---|---|---|
| Gerar sugestões na API a partir do snapshot de terreno existente | Reusa OpenStreetMap, elevação e NDVI/NDWI já cacheados; determinístico; testável sem Airflow | **Escolhida** |
| Gerar sugestões em nova DAG do Airflow | Separar processamento pesado do request | Exige nova DAG, artefatos e orquestração sem necessidade validada neste volume |
| Preencher sugestões apenas no frontend |Entrega visual rápida | Seria dado mockado, sem rastreabilidade nem persistência; contraria a proposta |

## Decisões adotadas para este scaffold

- Os estados canônicos de validação são `pending_confirmation`, `confirmed`, `corrected` e `rejected`. `pending` vira `pending_confirmation`; `validated` vira `confirmed`. Motivo: alinhar código, documentação e critérios sem perder decisões já tomadas.
- A origem das sugestões é o snapshot de terreno. Vegetação e água vêm das feições OpenStreetMap já consultadas; construções passam a fazer parte da mesma consulta. Motivo: cumprir MVP-09 com dados disponíveis e licença conhecida (ODbL), sem novo modelo.
- Confiança de feição cartográfica é heurística (`0.5`) e vem acompanhada de `quality_flags` indicando que não houve calibração. Motivo: preencher o campo exigido por AGD-015 sem fingir modelo probabilístico validado.
- A chave natural da sugestão é `source_name + osm_type + osm_id + categoria`, gravada em `attributes.suggestion_key`. Reprocessamento atualiza apenas sugestões `pending_confirmation`. Motivo: evitar duplicatas sem apagar decisões do usuário.
- `PATCH /elements/{id}` não aceita mais `validation_status`. A transição acontece somente em `POST /elements/{id}/validation`, que grava `validated_by` e `validated_at`. Motivo: impedir auto-validação pelo cliente e atender ADR 0003.
- Correção exige mudança real de classe, nome ou geometria; confirmação e rejeição não aceitam alterações. Motivo: distinguir os estados de forma auditable.
- Sugestões fora do polígono são recortadas; se o recorte ficar vazio, a feição é descartada com `quality_flags`. Motivo: fechar AGD-017 com teste de regressão.

## Contrato da API

- `POST /api/v1/properties/{property_id}/process` — autenticado, isolado por proprietário; responde `created`, `updated`, `skipped` e a lista de sugestões afetadas.
- `POST /api/v1/properties/{property_id}/elements/{element_id}/validation` — autenticado, isolado por proprietário; corpo com `status` e, apenas para `corrected`, `geometry`, `name`, `category` ou `attributes`; responde o elemento validado.
- `GET /api/v1/properties/{property_id}` passa a incluir sugestões territoriais pendentes em `inferences`, além das inferências de município/UF/módulo fiscal.

## Fluxo na interface

1. O mapa da propriedade mostra camadas de vegetação e água e as sugestões pendentes vindas de `inferences`.
2. Cada cartão exibe classe, nome, origem, data, método, confiança, qualidade e estado.
3. "Confirmar" e "Descartar" chamam o endpoint de validação; erro aparece inline, sem `alert()`.
4. "Corrigir" abre o formulário da categoria com `?edit=<id>`; ao salvar, geometria, nome e classe são enviados ao endpoint de validação com `status=corrected`.
5. O estado resultante volta ao mapa como `Confirmado`, `Corrigido` ou `Rejeitado`.

## Verificação

- Unitários: recorte, construção de sugestões, chave natural, transições de estado.
- Integração PostGIS: geração idempotente, isolamento por usuário, validação persistida, rejeição de escrita direta via PATCH, regressão de sugestão fora do perímetro.
- Frontend: testes de hooks, formatadores, revisão de sugestões e workspace.
- Comandos: `make lint`, `make typecheck`, `make test`, `docker compose --env-file .env -f infra/docker-compose.yml config -q`, `npm --prefix apps/web run lint`, `typecheck`, `test`, `build`.

## Referências

- `proposta.md`, seções 6 e 8.2 a 8.4 e MVP.
- `docs/decisions/0003-ia-incremental-e-validada.md`.
- `docs/quality/criterios-aceite.md`, CA-MVP-04, CA-MVP-05, CA-Q-01 e CA-Q-03.
- `docs/superpowers/specs/2026-12-18-agd-012-indicadores-rastreaveis-design.md`.
