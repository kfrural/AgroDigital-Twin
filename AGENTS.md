# AGENTS.md

Instruções para agentes de IA que trabalham neste repositório. Leia este arquivo antes de qualquer alteração.

## 1. Contexto obrigatório

1. Ler `proposta.md` — é a fonte primária do produto.
2. Ler `docs/README.md` — índice da documentação decisória.
3. Ler a ADR relevante em `docs/decisions/` antes de mudar uma decisão arquitetural.
4. Se a proposta não decide algo, registrar explicitamente: `Decisão adotada para este scaffold: ...` com justificativa curta.

Idioma: documentação e comunicação em português do Brasil. Identificadores de código em inglês. Sem emojis.

## 2. Branch e Git — regra absoluta

- **Nunca commitar, mesclar ou fazer push diretamente na `main`.**
- A branch de integração é `developer`. Todo trabalho começa nela.
- Para cada issue `AGD-###`, criar `feature/AGD-###-slug`, `fix/AGD-###-slug`, `docs/AGD-###-slug` ou `chore/AGD-###-slug` a partir de `developer`.
- Abrir PR sempre para `developer`. PR para `main` somente nos releases, e somente a partir de `developer`.
- Nunca usar `--force` em `developer` ou `main`; em branch própria, usar apenas `--force-with-lease` após rebase.
- Não fazer commit ou push sem o usuário pedir. Quando pedido, stagear apenas os arquivos intencionais; nunca `git add .` às cegas.
- Convenção de commit: `tipo(escopo): assunto no imperativo`, com `Refs: AGD-###` no rodapé. Ver `docs/processo/padroes-git.md`.

## 3. Estrutura do repositório

| Caminho | Responsabilidade |
|---|---|
| `proposta.md` | Proposta original do produto |
| `docs/` | Documentação de produto, arquitetura, dados, operação, qualidade e processo |
| `docs/superpowers/specs/` | Design doc aprovado |
| `docs/superpowers/plans/` | Planos de implementação task-by-task |
| `apps/api/` | Backend FastAPI + SQLAlchemy + PostGIS + Alembic |
| `apps/web/` | Frontend React + TypeScript + Vite + MapLibre |
| `pipelines/` | DAGs Airflow e funções geoespaciais |
| `infra/` | Docker Compose, Dockerfiles e nginx |
| `.github/` | CI, templates, labels |
| `scripts/` | Automação do GitHub Project |

Um arquivo, uma responsabilidade. Não misturar regras de domínio em routers nem lógica de UI em componentes de apresentação.

## 4. Verificação obrigatória antes de dizer "pronto"

```bash
make lint
make typecheck
make test
docker compose -f infra/docker-compose.yml config -q
```

No frontend: `npm --prefix apps/web run lint`, `typecheck`, `test` e `build`. Se algum comando não puder ser executado, dizer explicitamente o que não foi verificado — nunca presumir sucesso.

### Scripts de automação para agentes

```bash
# Revisão automatizada completa
python3 scripts/agent-review.py

# Testes automatizados com critérios de aceite
python3 scripts/agent-test.py
```

## 5. Regras de código

- Sem comentários no código, a menos que o usuário peça.
- Sem credenciais, tokens ou dados reais de produtores no repositório; apenas placeholders em `.env.example`.
- Geometrias são armazenadas em SRID 4326; área e perímetro são calculados em projeção métrica (UTM) antes de virar hectares.
- Toda sugestão automática precisa de origem, data, método, confiança quando aplicável e estado de validação.
- NDVI, NDWI e estimativas climáticas são indicadores de observação: nunca afirmar diagnóstico, produtividade, rutina sanitária ou regularização ambiental.
- Dados simulados devem estar identificados como simulados.
- Não introduzir Spark, Sedona, modelos de IA complexos ou sensores físicos sem decisão explícita e necessidade validada.
- **Validação de geometria**: sempre validar antes de persistir; retornar 422 com mensagem clara para geometrias inválidas.
- **Rastreabilidade**: todo dado criado deve ter `created_by`, `created_at`, `source_id` quando aplicável.
- **Isolamento**: todas as queries devem filtrar por `owner_id` / `property_id` do usuário autenticado.

## 6. GitHub Project — obrigatório em toda tarefa

- Project: **AgroDigital Twin**, board **Kanban**.
- Colunas: `Backlog`, `Pronto`, `Em Andamento`, `Revisão`, `Concluído`.
- Campos: `Prioridade`, `Área`, `Fase`.
- A lista canônica de issues está em `docs/project/issues.csv`. Toda nova issue deve ser criada primeiro nela e, em seguida, no board, com os quatro campos preenchidos. Nunca criar cartões avulsos sem a entrada correspondente no CSV.
- Usar `scripts/setup-github-project.sh` para criar ou sincronizar cartões e campos; o script é idempotente e evita duplicatas.
- **Antes de começar qualquer trabalho em uma issue, mover o cartão para `Em Andamento`.** Não editar código, docs, testes ou infraestrutura com o cartão em `Backlog`.
- Ao abrir PR, mover para `Revisão`. Após merge em `developer`, ou após commit direto em `developer` explicitamente autorizado e com verificações passando, mover para `Concluído`.
- Para mover um cartão: `gh project item-edit 13 --owner @me --url <url-da-issue> --field Status --value "<coluna>"`.
- Ao final de cada tarefa, conferir o estado real do board e corrigir o cartão. Se `gh` não estiver autenticado, registrar o bloqueio explicitamente; nunca presumir que o board foi atualizado.

## 7. Comportamento esperado

- Ser direto: responder com o que foi feito, o que foi verificado e o que ficou pendente.
- Não inventar métricas, resultados de validação ou funcionalidades fora da proposta.
- Mudanças que alteram escopo, arquitetura, prazo ou modelo de dados exigem confirmação explícita do usuário antes de serem aplicadas.
- Ao terminar, atualizar a documentação correspondente e o plano em `docs/superpowers/plans/` quando a mudança alterar o que estava planejado.

## 8. Padrões de implementação por camada

### Backend (apps/api)

**Routers** (`src/agrodigital/routers/`):
- Apenas responsabilidades HTTP: parsing, validação de entrada, serialização de saída, status codes
- Delegam regras de domínio para services
- Usam dependências FastAPI para autenticação, autorização, database session
- Não contêm lógica de negócio complexa

**Services** (`src/agrodigital/services/`):
- Regras de domínio puras, testáveis sem framework web
- Funções com assinaturas tipadas, sem side effects ocultos
- Operações geoespaciais em `geometry.py`, `terrain.py`, `territory.py`, `classification.py`

**Models** (`src/agrodigital/models.py`):
- SQLAlchemy 2.0 com Mapped/Annotated
- Auditoria via `AuditMixin` (created_at, updated_at, created_by, updated_by)
- Índices espaciais GIST em geometrias
- Constraints de validação no banco (ex: severity, status enums)

**Schemas** (`src/agrodigital/schemas.py`):
- Pydantic v2 com validação rigorosa
- `GeometryPayload` valida GeoJSON types permitidos
- Separação clara entre Create/Update/Read

### Frontend (apps/web)

**Componentes** (`src/components/`):
- Um componente por arquivo, responsabilidade única
- Props tipadas com TypeScript interfaces
- Estado local mínimo; dados do servidor via React Query hooks
- Acessibilidade: aria-labels, roles, keyboard navigation

**Hooks** (`src/hooks/`):
- Abstração de chamadas de API (`useProperty`, `useElements`, `useTerrain`, etc.)
- Cache e invalidação via React Query
- Tratamento de erros padronizado

**Páginas** (`src/pages/`):
- Componente de rota, compõe componentes menores
- Gerencia estado de UI local (modais, formulários)
- Não contém lógica de negócio

**Estilos** (`src/styles/`):
- CSS Modules ou CSS global com variáveis CSS
- Design system: cores, espaçamento, tipografia em `:root`
- Responsivo: mobile-first, breakpoints 360/768/1024/1440

### Pipelines (pipelines/)

**DAGs** (`pipelines/dags/`):
- Orquestração apenas; lógica em `pipelines/geo/`
- Tasks idempotentes, com retry e timeout configurados
- Outputs versionados no MinIO (COG, GeoParquet)

**Geo** (`pipelines/geo/`):
- Funções puras: `indices.py` (NDVI, NDWI), `clipping.py`, `terrain.py`, `validation.py`
- Testáveis independentemente do Airflow
- Máscara de nuvem/NaN obrigatória em índices espectrais

## 9. Critérios de aceite do MVP (checklist)

Antes de considerar uma feature "pronta", verificar:

- [ ] **Geometria**: Polígono válido, SRID 4326, área/perímetro calculados em UTM
- [ ] **Rastreabilidade**: Todo elemento tem origem, data, método, confiança, validation_status
- [ ] **Isolamento**: Usuário só vê suas propriedades; 404/403 para acesso não autorizado
- [ ] **Indicadores**: NDVI/NDWI como observação, nunca diagnóstico
- [ ] **Dados simulados**: Marcados explicitamente com `simulated: true` e fonte "simulado"
- [ ] **Acessibilidade**: Componentes testados com screen reader, navegação por teclado
- [ ] **Responsivo**: Funciona em 360px, 768px, 1024px, 1440px sem overflow horizontal
- [ ] **Testes**: Unitários + integração passando; cobertura de casos de erro
- [ ] **Lint/Typecheck**: Zero erros em `make lint`, `make typecheck`
- [ ] **Build**: `npm run build` e `docker compose config -q` sem erros

## 10. Fluxo de trabalho recomendado para agentes

1. **Entender a issue**: Ler `proposta.md`, `docs/README.md`, issue no GitHub Project
2. **Planejar**: Criar plano task-by-task em `docs/superpowers/plans/` se feature nova
3. **Implementar**: Seguir padrões da camada (router → service → model/schema)
4. **Testar**: Escrever testes antes/em paralelo (TDD quando possível)
5. **Verificar**: Rodar `make lint && make typecheck && make test`
6. **Documentar**: Atualizar docs se mudou comportamento ou API
7. **Commit**: Seguir convenção `tipo(escopo): assunto` com `Refs: AGD-###`
8. **PR**: Abrir para `developer`, mover card para `Revisão`

## 11. Armadilhas comuns a evitar

- ❌ Colocar lógica de domínio em routers (use services)
- ❌ Chamar API direto em componentes (use hooks)
- ❌ Calcular área/perímetro em graus (use UTM via `geometry.py`)
- ❌ Retornar 500 para geometria inválida (retorne 422)
- ❌ Misturar dados simulados com reais sem label
- ❌ Afirmar diagnóstico a partir de NDVI/NDWI/clima
- ❌ Commitar segredos ou `.env` real
- ❌ `git add .` sem revisar diff
- ❌ Push direto para `main` ou `developer` sem PR

## 12. Comandos úteis

```bash
# Desenvolvimento local
make dev-up          # Sobe stack completa (db, minio, api, worker, web, nginx)
make dev-down        # Para stack
make dev-logs        # Logs da stack

# Testes
make test            # Todos os testes (API + Web)
cd apps/api && uv run pytest -v
cd apps/web && npm run test

# Qualidade
make lint            # Ruff (API) + ESLint (Web)
make typecheck       # mypy (API) + tsc (Web)

# Banco de dados
make migrate         # Roda migrations Alembic
make seed            # Popula dados simulados

# GitHub Project
./scripts/setup-github-project.sh  # Sincroniza issues/cards
```

## 13. Referências rápidas

- Proposta: `proposta.md`
- Documentação índice: `docs/README.md`
- ADRs: `docs/decisions/`
- Design docs: `docs/superpowers/specs/`
- Planos: `docs/superpowers/plans/`
- Issues CSV: `docs/project/issues.csv`
- Padrões Git: `docs/processo/padroes-git.md`
- Scripts automação: `scripts/`