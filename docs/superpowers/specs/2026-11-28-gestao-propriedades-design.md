# Gestão de Propriedades Ponta a Ponta — Design

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Intenção:** transformar o protótipo atual em um fluxo utilizável de gestão de propriedades: o produtor entra, cadastra um perímetro, vê suas propriedades, abre o detalhe, corrige metadados e geometria e remove o que não quer mais.

**Público:** produtor ou técnico usando o navegador, com uma API FastAPI/PostGIS protegida por JWT.

## Goals

- Login funcional no frontend, com token Bearer enviado em todas as chamadas autenticadas.
- Contrato único entre API e frontend: `snake_case`, campos anuláveis onde a API já permite, sem conversão informal de `areaHa`.
- Cadastro persistido no PostGIS com área e perímetro calculados em UTM pelo backend.
- Lista com filtros por nome, município, UF e classe; detalhe carregado por id.
- Edição de metadados e do perímetro com inclusão, remoção e arraste de vértices.
- Exclusão de propriedade com confirmação e isolamento rigoroso por `owner_id`.
- Indicadores de erro, carregamento e sucesso sem deixar ações silenciosas.

## Non-goals

- Organizations, memberships, papéis e permissões além de `owner_id`.
- Tabela `audit_log`, versionamento histórico do perímetro ou `deleted_at`.
- Integração real com Sentinel, INMET ou NASA POWER.
- Novos modelos de IA, Spark/Sedona ou diagnóstico agronômico automático.
- Mudança no esquema PostGIS além dos campos já existentes.

## Anti-goals

- Deixar o botão “Salvar propriedade” como no-op.
- Exibir dados simulados como se fossem conclusões técnicas.
- Aceitar geometria inválida e transformar isso em erro 500.
- Recriar o mapa ou perder overlays ao editar vértices.

## Constraints

- Geometrias em SRID 4326; área e perímetro calculados em projeção métrica UTM antes de virar hectares/metros.
- Toda sugestão automática precisa de origem, data, método, confiança quando aplicável e estado de validação.
- NDVI, NDWI e clima são indicadores de observação, nunca diagnóstico.
- Dados simulados devem estar identificados como simulados.
- Sem comentários no código; sem segredos no repositório.
- Idioma de documentação e comunicação: português do Brasil; identificadores de código em inglês.
- Um arquivo, uma responsabilidade; regras de domínio ficam fora dos routers e lógica de UI fora de componentes de apresentação.

## Approaches consideradas

1. **Ajustar só o frontend para o contrato atual da API.** Barato, mas não entrega edição, filtros, exclusão nem isolamento robusto. Rejeitado.
2. **Frontend + backend no modelo atual.** Mantém o esquema, adiciona endpoints de mutação, filtros, tratamento de erro e autenticação no cliente. Entrega o fluxo completo com risco controlado. Escolhido.
3. **Migração para exclusão lógica, auditoria e papéis.** Mais completo no longo prazo, mas altera modelo de dados e todas as consultas; exigiria decisão explícita e atrasaria o MVP. Rejeitado por ora.

## Decisões adotadas para este scaffold

- Exclusão é física com cascade controlado pelo banco, porque `deleted_at` ainda não existe no esquema; a UI exige confirmação e a API exige posse.
- Token JWT fica em `sessionStorage` sob `agrodigital.token`, não em cookie: não há ainda decisão de sessão segura com HttpOnly e CSRF.
- `created_by` e `updated_by` passam a ser preenchidos com o usuário autenticado; não há tabela de auditoria separada.
- Atividades permanecem códigos estáveis em minúsculas no payload; a UI converte para rótulos em pt-BR.
- Quando a geometria muda, área/perímetro/classe são recalculados; município, UF e módulo fiscal declarados pelo usuário são preservados, e inferências antigas não são apagadas automaticamente.
- A edição de geometria usa a mesma instância do MapLibre e não chama `setStyle`, `map.remove()` nem `setData()` nas overlays.
- `GET /properties` continua respondendo um array simples (`PropertyList`) com `limit`/`offset`; o envelope com cursor de `docs/architecture/api.md` permanece como evolução futura e não é implementado nesta issue.
- `PUT /properties/{id}/geometry` preserva município, UF e módulo fiscal atuais, recalcula área, perímetro e classe quando possível e não cria novas inferências; inferências antigas permanecem como registro histórico.
- Códigos canônicos de atividade: `agricultura`, `pecuaria`, `mista`, `hortifruti`. A UI mapeia para `Agricultura`, `Pecuária`, `Mista` e `Hortifruti` e normaliza rótulos antigos ao carregar.

## Arquitetura da mudança

### Backend

- `schemas.py`: `PropertyUpdate`, `PropertyGeometryUpdate`, `PropertyFilter` e validação restrita a `Polygon` para propriedades.
- `routers/properties.py`: `PATCH /properties/{id}`, `PUT /properties/{id}/geometry`, `DELETE /properties/{id}`, filtros e paginação em `GET /properties`, preenchimento de audit fields e `422` para geometria inválida.
- Reuso das funções existentes em `services/geometry.py`, `services/territory.py` e `services/classification.py`.

### Frontend

- `lib/api.ts`: helper único com `Authorization`, `apiGet`, `apiPost`, `apiPatch`, `apiPut`, `apiDelete`; base padrão `http://localhost:8000/api/v1`.
- `lib/auth.ts`: leitura, gravação e limpeza do token em `sessionStorage`.
- `types/api.ts` e `hooks/useProperties.ts`: contrato snake_case e hooks de listagem, detalhe e mutações.
- `components/PropertyForm.tsx`: formulário reutilizável para cadastro e edição, com origem declarada.
- `components/PropertyList.tsx`: lista filtrável com navegação para o detalhe.
- `components/MapCanvas.tsx`: edição de vértices com arraste, remoção, desfazer e geometria inicial.
- `pages/LoginPage.tsx`, `HomePage.tsx`, `PropertyPage.tsx` e `AppShell.tsx`: fluxo completo e estados de erro.

## Resultado esperado

Um fluxo que pode ser demonstrado do zero: registrar usuário via API, fazer login na UI, desenhar polígono, salvar, ver na lista, filtrar, abrir detalhe, editar nome e vértices, excluir e confirmar que o registro desapareceu. Nenhuma ação fica sem resposta visível.

## Estado da implementação e verificação (Task 7)

Documentação e evidências consolidadas em `docs/operations/execucao-e-testes.md`, `docs/architecture/api.md`, `docs/operations/configuracao.md`, `docs/project/kanban.md`, `docs/README.md` e `apps/web/README.md`. A verificação foi executada no worktree da AGD-051 com BASE `56dc3c0`: lint, typecheck, testes backend, integração com PostGIS (`7 passed`), lint/typecheck/teste/build da web e validação do Compose concluídos sem erro. Os detalhes e as saídas observadas estão no guia de execução.

Pendência observada: o helper de login da web envia `POST {VITE_API_BASE_URL}/token`, enquanto a API expõe `POST /auth/token`; os testes da web mockam essa chamada. O alinhamento do caminho é necessário para a demonstração ponta a ponta do login pela interface e não foi alterado nesta task documental. A camada de satélite de AGD-050 permanece no PR #51, em `Revisão`, separada desta branch.
