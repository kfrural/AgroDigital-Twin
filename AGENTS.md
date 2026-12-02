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

## 5. Regras de código

- Sem comentários no código, a menos que o usuário peça.
- Sem credenciais, tokens ou dados reais de produtores no repositório; apenas placeholders em `.env.example`.
- Geometrias são armazenadas em SRID 4326; área e perímetro são calculados em projeção métrica (UTM) antes de virar hectares.
- Toda sugestão automática precisa de origem, data, método, confiança quando aplicável e estado de validação.
- NDVI, NDWI e estimativas climáticas são indicadores de observação: nunca afirmar diagnóstico, produtividade, rutina sanitária ou regularização ambiental.
- Dados simulados devem estar identificados como simulados.
- Não introduzir Spark, Sedona, modelos de IA complexos ou sensores físicos sem decisão explícita e necessidade validada.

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
