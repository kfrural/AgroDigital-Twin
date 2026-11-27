# Contribuindo

## Escopo

Este repositório contém a documentação do AgroDigital Twin. Contribuições devem manter alinhamento com a [proposta](../proposta.md) e com os limites do MVP.

## Princípios

- Não inventar resultados, métricas medidas ou funcionalidades fora do escopo.
- Marcar lacunas da proposta como `Decisão adotada para este scaffold: ...`.
- Escrever em português do Brasil, tom técnico e objetivo.
- Preferir tabelas, comandos e exemplos curtos.
- Não usar emojis.

## Fluxo de contribuição

1. Partir de `developer` e criar branch descritiva: `docs/AGD-###-<tema-curto>`. Nunca trabalhar diretamente na `main`.
2. Editar arquivos em `docs/`.
3. Verificar links relativos e consistência terminológica.
4. Abrir PR para `developer` com resumo, arquivos afetados e decisões adotadas.
5. Seguir integralmente os [padrões de Git, commit e push](processo/padroes-git.md).

## Convenções de documentação

- Um assunto principal por arquivo.
- Títulos em português, nomes de arquivos em kebab-case.
- Links relativos entre documentos.
- Incluir seção "Referências" quando houver dependência de outros docs.
- Diferenciar claramente: observação, estimativa, previsão, recomendação.

## Convenções para decisões

- Decisões relevantes devem virar ADR em `docs/decisions/`.
- Nome: `NNNN-titulo-curto.md`.
- Status inicial: `Proposta`, `Aceita` ou `Substituída`.

## Checklist de PR

- [ ] Conteúdo alinhado à proposta.
- [ ] Sem promessas de funcionalidade fora do MVP/V2/V3.
- [ ] Sem segredos, credenciais ou dados privados.
- [ ] Links relativos funcionando.
- [ ] Termos e siglas consistentes com o [glossário](glossario.md).

## Revisão

- Mudanças de arquitetura/dados: revisar com engenharia e geoprocessamento.
- Mudanças de indicadores/modelos: revisar com validação científica.
- Mudanças de segurança/LGPD: revisar com responsável por privacidade/segurança.
