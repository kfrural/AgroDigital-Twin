# Experiência completa do produto — design doc

> **For agentic workers:** implementar via `docs/superpowers/plans/2026-11-29-experiencia-produto.md`.

**Data:** 2026-11-29
**Issue:** AGD-054
**Status:** implementado em 2026-11-29

## Objetivo

Transformar o frontend em uma experiência completa: uma landing pública que explica o produto antes do login, acesso à propriedade com mapa e inventário dos elementos `casa`, `lago`, `lavoura` e `curral`, telas dedicadas por elemento e uma área de recomendações baseada em observações rastreáveis.

## Decisões adotadas para este scaffold

- Decisão adotada para este scaffold: a rota `/` mostra a landing para visitantes sem token e o painel para usuários autenticados, evitando uma rota pública separada e mantendo o retorno pós-login no mesmo endereço.
- Decisão adotada para este scaffold: `casa`, `lago`, `lavoura` e `curral` são categorias fixas da interface, persistidas no campo `category` já existente em `TerritoryElement`; nenhuma tabela nova é criada.
- Decisão adotada para este scaffold: a API recebe `GET`, `PATCH` e `DELETE /properties/{property_id}/elements/{element_id}` para que o inventário seja realmente editável, reaproveitando o modelo e a validação de geometria existentes.
- Decisão adotada para este scaffold: recomendações são apresentadas a partir de `alerts` e `indicators` existentes; o frontend não inventa diagnóstico nem resultado produtivo.
- Decisão adotada para este scaffold: a landing usa um desenho vetorial de folha de levantamento em vez de foto ou ilustração de banco de imagens, para manter a identidade ligada ao cadastro geométrico.
- Decisão adotada para este scaffold: casa e curral usam `Point`; lago e lavoura usam `Polygon` fechado, porque lagos e lavouras são áreas e o desenho de perímetro existente já garante no mínimo três vértices.
- Decisão adotada para este scaffold: `MapCanvas` expõe `selectionMode`, `selectedGeometry` e `onGeometryChange` para reutilizar o mesmo palco de mapa sem duplicar instâncias do MapLibre.

## Sistema visual

### Cor

| Token | Valor | Uso |
|---|---|---|
| `--soil` | `#1D2A22` | fundo escuro da navegação e títulos |
| `--field` | `#2E5D43` | ação primária e linhas do terreno |
| `--moss` | `#7EA36A` | destaques de observação e elementos |
| `--paper` | `#F7F7F0` | fundo das páginas |
| `--ochre` | `#C08A2E` | seleção de estado e chamada primária |
| `--signal` | `#A8472B` | erro e validação pendente |

Grid e separadores usam `color-mix(in srgb, var(--field) 18%, var(--paper))`, sem nova variável de cor.

### Tipografia

- IBM Plex Sans para títulos, interface e texto corrido; pesos 400, 600 e 700.
- IBM Plex Mono exclusivamente para coordenadas, áreas, perímetros, ids e datas.
- Títulos em sentence case. Sem labels em caixa alta e sem verbo decorativo precedido de seta.
- Medida de leitura alvo: até 62 caracteres por linha.

### Layout

A landing abre com uma folha de levantamento ao lado da chamada: o bloco vetorial mostra o perímetro e os quatro elementos com etiquetas curtas. O texto fica à esquerda, alinhado à esquerda, com a chamada "Abrir meu terreno" logo abaixo do parágrafo principal.

A aplicação autenticada usa uma barra lateral estreita com os destinos Propriedades, Casa, Lago, Lavoura, Curral e Recomendações, um cabeçalho com o nome da propriedade e um palco de mapa à esquerda com painel de inventário à direita. No celular, a barra lateral vira navegação inferior e o painel passa para baixo do mapa.

A folha de levantamento é o elemento memorável. Todo o resto permanece disciplinado: sem gradientes, sem sombras idênticas em cartões repetidos, sem eyebrow em caixa alta e sem numeração decorativa.

### Revisão contra os padrões genéricos

- O fundo não é creme quente com acento terracota: o papel é esverdeado e o acento é ocre de marcação de campo.
- O destaque não é um número grande com rótulo pequeno: é o desenho do perímetro com os elementos internos.
- Os conteúdos não são divididos em cartões idênticos: a landing usa linhas de inventário e a aplicação usa palco de mapa mais painel.
- O monoespaçado não é usado como rótulo decorativo: ele aparece só onde há dado numérico ou identificador.
- O movimento é único e discreto: a folha de levantamento entra uma vez no carregamento; respeito a `prefers-reduced-motion`.

## Escopo funcional

1. Landing pública com explicação do produto, elementos acompanhados, sequência de uso e aviso de que observações não são diagnóstico.
2. Login com a mesma identidade visual e retorno ao painel.
3. Painel com mapa, cadastro, filtros, resumo da página carregada e lista de propriedades.
4. Ficha da propriedade com edição de metadados e geometria, inferências rastreáveis e exclusão confirmada.
5. Inventário de elementos com rotas por categoria, criação, leitura, edição e exclusão.
6. Recomendações com alertas e indicadores da API, origem, data, método, confiança e estado de validação quando aplicável.

## Fora de escopo

- Detecção automática de casa, lago, lavoura ou curral a partir de imagem.
- Afirmação de diagnóstico, produtividade, rotina sanitária ou regularização ambiental e fundiária.
- Novos modelos de dados, Spark, Sedona, sensores físicos ou integrações externas além do geocodificador já existente.

## Verificação

- `npm --prefix apps/web run lint`, `typecheck`, `test`, `build`.
- `make lint`, `make typecheck`, `make test`.
- `gh pr checks` com Docs, Backend e Web verdes.
