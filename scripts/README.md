# Configuração do GitHub Project

Este diretório contém a automação local para criar o board Kanban do AgroDigital Twin. O script usa apenas a sessão autenticada do `gh`, não recebe tokens e não executa commits.

## Pré-requisitos

- GitHub CLI (`gh`) instalado.
- `jq` instalado.
- Acesso de escrita ao repositório e permissão de projetos na conta.

## Autenticação

```bash
gh auth login --web --scopes "repo,project"
gh auth status
```

Se a conta já estiver autenticada sem o escopo de projetos:

```bash
gh auth refresh -h github.com -s project
```

## Execução

Na raiz do repositório:

```bash
bash scripts/setup-github-project.sh
```

Para usar outros valores:

```bash
OWNER=kfrural REPO=AgroDigital-Twin PROJECT_TITLE="AgroDigital Twin" bash scripts/setup-github-project.sh
```

Variáveis aceitas:

- `OWNER`: dono do projeto e do repositório. Padrão: `kfrural`.
- `REPO`: nome do repositório. Padrão: `AgroDigital-Twin`.
- `PROJECT_TITLE`: título do projeto. Padrão: `AgroDigital Twin`.
- `CSV_FILE`: caminho alternativo para o CSV. Padrão: `docs/project/issues.csv`.

## O que o script cria

- O projeto `AgroDigital Twin` com os campos:
  - Status: Backlog, Pronto, Em Andamento, Revisão, Concluído.
  - Prioridade: Alta, Média, Baixa.
  - Área: Backend, Frontend, Dados, Geo, Docs.
  - Fase: MVP, V2, V3.
- A view Kanban agrupada por Status.
- Os milestones `M1-Fundação`, `M2-Interpretação`, `M3-Gestão`, `M4-Inteligência`, `M5-Qualidade` e `M6-Piloto`.
- As labels definidas em `.github/labels.yml`.
- As issues de `docs/project/issues.csv`, com título no formato `AGD-XXX - título`, labels, milestone e valores de campo preenchidos.

A execução é idempotente: projeto, milestones, labels, issues e itens existentes são reutilizados. Issues são localizadas pelo prefixo `AGD-XXX` no título. Labels são atualizadas com `--force`. Nenhuma duplicata é criada em uma segunda execução.

O CSV usa vírgula como separador de colunas e ponto e vírgula para separar labels dentro da coluna `labels`. Os campos de texto não contêm vírgulas.

A milestone é derivada do identificador:

- `AGD-001` a `AGD-010`: M1-Fundação.
- `AGD-011` a `AGD-017`: M2-Interpretação.
- `AGD-018` a `AGD-024`: M3-Gestão.
- `AGD-025` a `AGD-030`: M4-Inteligência.
- `AGD-031` a `AGD-034`: M5-Qualidade.
- `AGD-035` a `AGD-036`: M6-Piloto.

## Verificação

```bash
gh project list --owner kfrural
gh issue list --repo kfrural/AgroDigital-Twin --search "AGD- in:title" --limit 100
gh api repos/kfrural/AgroDigital-Twin/milestones --jq '.[].title'
gh label list --repo kfrural/AgroDigital-Twin
```

Confira no navegador se a view Kanban está agrupada pelas colunas de Status. Caso o GitHub tenha alterado o esquema GraphQL de views, o script avisa e mantém os demais itens criados; o agrupamento pode ser ajustado manualmente na interface do projeto.
