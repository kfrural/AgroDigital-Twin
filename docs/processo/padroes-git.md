# Padrões de Git, commit e push

Este documento define como o código do AgroDigital Twin entra no repositório. Ele se aplica a pessoas e a agentes de IA.

## 1. Princípios

1. **Nunca commitar nem fazer push diretamente na `main`.** A `main` só recebe código via pull request aprovado a partir de `developer`.
2. **`developer` é a branch de integração.** Todo trabalho começa em `developer` e termina em um PR de volta para `developer`.
3. **Uma issue, uma branch, um propósito.** Cada branch resolve no máximo uma issue `AGD-###`.
4. **Nada quebra a branch de integração.** Antes de abrir PR, lint, checagem de tipos e testes relevantes devem passar.
5. **Nenhum segredo entra no repositório.** Use `.env.example` com placeholders; valores reais ficam apenas no ambiente de execução.

## 2. Árvore de branches

| Branch | Função | Proteção |
|---|---|---|
| `main` | Estado estável e versionado. Base de releases. | Somente PR vindo de `developer`; sem push direto; CI obrigatório. |
| `developer` | Integração contínua do MVP. Branch padrão de trabalho. | Sem push direto; PR obrigatório; CI obrigatório. |
| `feature/AGD-###-slug` | Funcionalidade nova. | Criada a partir de `developer`. |
| `fix/AGD-###-slug` | Correção de comportamento. | Criada a partir de `developer`. |
| `docs/AGD-###-slug` | Documentação. | Criada a partir de `developer`. |
| `chore/AGD-###-slug` | Infra, CI, dependências. | Criada a partir de `developer`. |
| `hotfix/AGD-###-slug` | Correção urgente em produção. | Criada a partir de `main`, com PR para `main` **e** `developer`. |

## 3. Fluxo padrão

```bash
git switch developer
git pull --ff-only origin developer
git switch -c feature/AGD-007-area-perimetro

# trabalho + testes

git add <arquivos-intencionais>
git commit -m "feat(geo): calcular area e perimetro do perimeter"

git push -u origin feature/AGD-007-area-perimetro
```

Depois: abrir PR com base em `developer`, comparando `feature/AGD-007-area-perimetro`. Título do PR: `AGD-007: calcular área e perímetro do perímetro`.

Releases: quando `developer` estiver estável, abrir PR `developer -> main`, aplicar tag `vX.Y.Z` (SemVer) na `main` e mesclar de volta em `developer` se houve hotfix.

## 4. Mensagens de commit

Formato: Conventional Commits.

```
<tipo>(<escopo>): <assunto no imperativo>

<corpo opcional: o que mudou e por quê>

<rodapés opcionais>
Refs: AGD-007
BREAKING CHANGE: descrição da quebra de compatibilidade
```

### Tipos

| Tipo | Uso |
|---|---|
| `feat` | Funcionalidade nova |
| `fix` | Correção de bug |
| `docs` | Documentação |
| `refactor` | Mudança interna sem alterar comportamento |
| `test` | Testes |
| `perf` | Melhoria de desempenho |
| `build` | Build, dependências, Docker |
| `ci` | Pipelines de CI/CD |
| `chore` | Manutenção geral |

### Escopos

`api`, `web`, `pipelines`, `geo`, `data`, `infra`, `docs`, `project`.

### Regras do assunto

- Imperativo em português: "adicionar", "corrigir", "validar", não "adicionado" ou "adiciona".
- Máximo de 72 caracteres, sem ponto final.
- Sem `WIP`, `fix`, `update` soltos.
- Uma mudança lógica por commit; inclua testes e documentação no mesmo commit quando fizerem parte da mudança.

### Exemplos

```
feat(geo): validar poligono antes de calcular area

Rejeita geometrias invalidas e geometrias com menos de 3 vertices.
A medida continua em UTM antes da conversao para hectares.

Refs: AGD-007
```

```
fix(api): exigir token nas rotas de propriedade

Refs: AGD-004
```

```
docs(project): documentar padroes de commit e push

Refs: AGD-035
```

Mudanças incompatíveis usam `!` no tipo/escopo ou o rodapé `BREAKING CHANGE:`.

## 5. Push, rebase e force push

- Primeiro push: `git push -u origin <branch>`.
- Atualizações: `git push`.
- Se `developer` avançou: `git fetch origin && git rebase origin/developer`, resolver conflitos e `git push --force-with-lease origin <branch>` **apenas na sua branch de trabalho**.
- **Nunca** usar `--force` ou `--force-with-lease` em `developer` ou `main`.
- Não mesclar `developer` dentro da branch de trabalho; use rebase para manter histórico linear.

## 6. Checklist antes de abrir PR

```bash
make lint
make typecheck
make test
docker compose --env-file .env -f infra/docker-compose.yml config -q
```

Além disso:

- PR aponta para `developer` (exceto hotfix e release).
- Título referencia a issue `AGD-###`.
- Corpo descreve critério de aceite e como foi verificado.
- Documentação afetada foi atualizada.
- Nenhum segredo, token, `.env` real ou dado de produtor foi incluído.
- Card correspondente no GitHub Project foi movido para `Revisão`.

## 7. Configuração recomendada do repositório

- Proteger `main` e `developer`: exigir PR, pelo menos 1 aprovação, status checks do CI e histórico linear.
- Desativar force push e deleção nessas branches.
- Exigir que as conversas sejam resolvidas antes do merge.
- Usar squash merge em PRs de feature para manter um commit por issue.

## 8. Atualização do board

Ao iniciar uma issue, mover o card de `Pronto` para `Em Andamento`. Ao abrir PR, mover para `Revisão`. Após o merge em `developer`, mover para `Concluído`. Preencher sempre `Prioridade`, `Área` e `Fase` no Project.
