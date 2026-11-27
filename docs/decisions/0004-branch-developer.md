# ADR 0004 — Modelo de branches com developer como integração

**Status:** Aceita
**Data:** 2026-11-27

## Contexto

A proposta não define política de branches. Sem uma regra explícita, alterações podem chegar diretamente na `main`, misturando código não validado com a linha estável de releases.

## Decisão adotada para este scaffold

`developer` é a branch de integração. `main` só recebe código por pull request vindo de `developer`, em releases. Cada issue `AGD-###` recebe uma branch própria criada a partir de `developer` (`feature`, `fix`, `docs` ou `chore`). Nunca haverá commit ou push direto em `main`. Force push é proibido em `developer` e `main`.

## Consequências

- Histórico de `main` permanece estável e versionável.
- Toda mudança passa por PR, CI e revisão antes de integrar.
- Hotfixes precisam ser mesclados em `main` e `developer`.
- A política deve ser aplicada também por agentes de IA, conforme `AGENTS.md`.

## Alternativas rejeitadas

- **Trunk-based direto na `main`:** simples, mas contradiz a necessidade de ambientes separados e validação do piloto.
- **Branch por releases apenas:** reduz PRs, mas dificulta isolar issues e rastrear critérios de aceite.

## Referências

- [Padrões de Git, commit e push](../processo/padroes-git.md)
