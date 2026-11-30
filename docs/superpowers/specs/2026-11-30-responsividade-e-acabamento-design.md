# AGD-056 - Responsividade e acabamento visual — design doc

> **For agentic workers:** implementar via plano task-by-task a ser criado em `docs/superpowers/plans/`.

**Data:** 2026-11-30
**Issue:** AGD-056
**Status:** proposto

## Objetivo

Eliminar quebras de layout e elevar o acabamento visual das telas autenticadas e da landing sem alterar API, modelo de dados, autenticação ou regras de observação. O mapa continua sendo a âncora da aplicação: o contexto ao redor dele se reorganiza por largura de tela, com hierarquia clara, alvos de toque generosos e tipografia legível.

## Por que agora

A auditoria visual local em 360 px e 1024 px mostrou três problemas concretos. Nas recomendações, `scrollWidth=365` em 360 px: `.card`, `.element-list` e `.element-card` ficam em `349px`, influenciados pelo `margin-left:40px` padrão de `dd`. Na sidebar, `.app-shell` reserva uma coluna fixa de `96px` e `.sidebar` usa `24px 12px`, com coluna em navegação, o que quebra o rail em 1024 px. Na landing, 14 textos ficam abaixo de `12px`, incluindo rótulos do SVG `SurveySheet` e `.process-trail__state` em `11px`.

A AGD-055 entregou identidade e cadastro, mas não resolveu o comportamento em telas pequenas nem o acabamento das telas autenticadas. A proposta do produto exige leitura do território como trabalho central; portanto, a direção visual deve reforçar o mapa, não competir com ele.

## Metas

- Adotar o padrão `Mapa âncora`: mapa em destaque no desktop, rail compacto no tablet e mapa no topo com painel inferior no celular.
- Eliminar overflow horizontal em 360 px e 1024 px nas rotas públicas e autenticadas.
- Garantir alvos de toque com área mínima de `44px` e foco visível em navegação, filtros e ações principais.
- Elevar os textos secundários para no mínimo `12px` e o texto corrido para `14px`, sem perder densidade informativa.
- Manter a paleta e as fontes já definidas, sem gradientes, cartões idênticos ou aparência de analytics genérico.
- Preservar a linguagem de observação: NDVI, NDWI e clima continuam sendo sinais com origem, data, método e validação, nunca diagnóstico.
- Registrar capturas antes e depois com Playwright sobre o servidor de desenvolvimento, nunca com `file://`.

## Não metas

- Trocar MapLibre, adicionar biblioteca de UI, framework de CSS, ícones pagos ou novos pacotes npm.
- Alterar endpoints, contratos de API, migrações, modelos de dados ou regras de cálculo de área e perímetro.
- Introduzir Spark, Sedona, modelos complexos de IA, sensores físicos ou imagens de terceiros.
- Afirmar diagnóstico, produtividade, rotina sanitária, regularização ambiental ou fundiária.
- Redesenhar o fluxo de cadastro de propriedade além dos ajustes visuais necessários para evidenciar erro e validação.
- Criar dados simulados novos ou usar dados reais de produtores no repositório.

## Anti-metas

Um dashboard genérico com grade de cartões repetidos, gradientes decorativos e números grandes sem contexto. Uma sidebar que desaparece no tablet sem substituto. Um painel inferior no celular que esconda o mapa ou exija rolagem para alcançar ações primárias. Textos pequenos usados para comprimir informação sem hierarquia.

## Restrições

- Documentação e interface em português do Brasil; identificadores de código em inglês.
- Sem comentários no código, credenciais reais ou dados de produtores no repositório.
- Geometrias permanecem em SRID 4326; área e perímetro continuam calculados em projeção métrica antes de virar hectares.
- As fontes IBM Plex Sans e IBM Plex Mono já estão instaladas via `@fontsource` e importadas em `apps/web/src/main.tsx`.
- O breakpoint atual de referência no CSS é `max-width: 900px`; a mudança pode ajustar esse ponto, mas precisa cobrir 360 px e 1024 px.
- Nenhuma sugestão automática pode aparecer sem origem, data, método, confiança quando aplicável e estado de validação.
- Verificação visual deve usar o servidor local em `http://127.0.0.1:3002` com a fingerprint esperada; capturas com `file://` não são aceitas.
- A paleta existente em `apps/web/src/styles/tokens.css` permanece: `--soil #1D2A22`, `--field #2E5D43`, `--moss #7EA36A`, `--paper #F7F7F0`, `--ochre #C08A2E` e `--signal #A8472B`.

## Abordagens consideradas

1. **Mapa âncora — escolhida.** O mapa permanece como elemento principal; painéis laterais, rail e painel inferior se reorganizam ao redor dele. A direção observa padrões map-first com camadas em chips e detalhe dependente de zoom; referência consultada: `https://blog.esrij.com/archives/69711`.
2. **Caderno de campo.** A aplicação viraria uma sequência de fichas e listas, com mapa em página separada. Seria mais confortável para leitura longa, mas enfraqueceria a relação com o território e exigiria navegação extra.
3. **Console compacto.** Tudo seria densificado em uma barra lateral estreita e tabelas. Reduziria movimento de layout, porém pioraria a leitura em 360 px e reforçaria a aparência de painel administrativo genérico.

A opção 1 foi escolhida porque preserva o trabalho central do produto, resolve os problemas medidos sem novo stack e permite verificação visual objetiva.

## Decisões adotadas para este scaffold

- Decisão adotada para este scaffold: o mapa permanece visível em todas as larguras; o contexto é que muda de posição, nunca o mapa inteiro.
- Decisão adotada para este scaffold: no desktop o mapa ocupa a área principal e o contexto aparece em painel lateral; no tablet o painel vira rail compacto; no celular o contexto vira painel inferior preservando altura útil do mapa.
- Decisão adotada para este scaffold: chips de camada e ações de zoom ficam sobre o mapa, com alvos de `44px`, sem empilhar controles sobre a legenda.
- Decisão adotada para este scaffold: detalhes de elementos e recomendações aparecem com mais ênfase em níveis de zoom próximos; em zoom afastado, a leitura privilegia extensão e contexto.
- Decisão adotada para este scaffold: a correção do overflow das recomendações é feita com CSS local no componente, sem alterar a semântica da lista nem aplicar `margin-left:0` global em `dd`.
- Decisão adotada para este scaffold: nenhuma dependência, endpoint ou modelo novo é introduzido; a entrega usa React, TypeScript, CSS e MapLibre já presentes.
- Decisão adotada para este scaffold: a auditoria visual é repetida antes e depois, com capturas nomeadas por rota e viewport e registro explícito do que não pôde ser verificado.

## Sistema visual

### Cor

| Token | Valor | Uso |
|---|---|---|
| `--soil` | `#1D2A22` | texto principal e fundo da navegação |
| `--field` | `#2E5D43` | ações primárias e linhas do terreno |
| `--moss` | `#7EA36A` | elementos de observação e apoio |
| `--paper` | `#F7F7F0` | fundo das páginas |
| `--ochre` | `#C08A2E` | marcação de campo e acento único |
| `--signal` | `#A8472B` | erro, pendência e validação necessária |

A paleta não muda. A mudança está no uso: `--ochre` marca apenas acento de campo e ação primária, `--moss` fica reservado a observação, e `--signal` identifica erro ou dado pendente de validação sem virar cor decorativa.

### Tipografia

- IBM Plex Sans para interface, títulos e texto corrido, nos pesos 400, 600 e 700.
- IBM Plex Mono apenas para coordenadas, medidas, datas, escala e identificadores técnicos.
- Texto corrido a partir de `14px`; rótulos secundários a partir de `12px`; títulos em `sentence case`.
- Sem caixa alta decorativa, sem seta apensa em chamada e sem monoespaçado usado apenas como textura visual.
- Medida de leitura alvo: até 62 caracteres por linha no painel de contexto e nas recomendações.
- A justificativa dos `14px` e `12px` é substituir a compressão que hoje produz 14 textos abaixo de `12px` na landing, sem transformar o painel em bloco de texto longo.

### Layout

No desktop acima do breakpoint de `900px`, a página abre com navegação compacta à esquerda, mapa em destaque no centro e painel de contexto à direita. `.app-shell` deixa de reservar coluna fixa de `96px` e passa a usar trilha flexível com limites mínimos e máximos. O painel direito agrupa propriedade selecionada, camadas, observações e recomendações; não vira uma grade de cartões iguais.

No tablet até `900px`, o painel direito vira rail compacto com ícones e rótulos curtos. A navegação mantém rótulos legíveis e colapsa apenas o que já tem equivalente textual. O mapa conserva largura suficiente para desenho e leitura de polígonos.

No celular, o mapa ocupa o topo com altura mínima estável e o painel de contexto aparece como folha inferior com cabo visível e alça de fechamento. Chips de camadas e ações de zoom ficam em faixa com rolagem própria, sem provocar rolagem horizontal da página. A folha inferior traz primeiro o estado da propriedade e a ação principal; detalhes técnicos vêm depois.

Nas recomendações, `.element-list` e `.element-card` deixam de depender de largura fixa de `349px`. Rótulo e valor são alinhados em linha própria ou em grade de duas colunas, com `dd` sem recuo padrão dentro do componente. O objetivo é eliminar `scrollWidth=365` em 360 px sem perder a associação entre rótulo e valor.

Na landing, a folha de levantamento mantém SVG autoral, mas com `viewBox`, escala e tamanhos de rótulo revisados para não depender de texto abaixo de `12px`. `.process-trail__state` sobe de `11px` para o mínimo definido, com os estados `nesta fase` e `planejado` preservados.

O detalhe de elementos e recomendações segue o zoom: em zoom afastado, painel mostra contagem e estado; em zoom próximo, mostra nome, origem, data, método e validação. Nenhum nível de zoom afirma diagnóstico.

### Elementos visuais

- `app.css`: reorganizar `.app-shell`, `.sidebar`, `.nav-list` e o bloco de `max-width: 900px` para rail e folha inferior; remover coluna rígida e larguras fixas que causam overflow.
- `RecommendationList.tsx`: manter lista semântica, substituir recuo padrão de `dd` por grade local e hierarquizar origem, data e estado de validação.
- `MapCanvas.tsx`: manter interação e geometria atuais; posicionar chips de camada e zoom com alvos de `44px` e evitar sobreposição com legenda.
- `DashboardPage.tsx`: preservar fluxo de criação, mas organizar ações e mensagens de erro para o novo painel de contexto sem duplicar estado.
- `SurveySheet.tsx`: revisar `viewBox`, escala e rótulos do SVG autoral para leitura em 360 px, sem imagem externa.
- `ProcessTrail.tsx`: aumentar o texto de estados e manter a lista ordenada semântica com traço de campo.
- `tokens.css`: manter a paleta; ajustar somente variáveis de espaçamento ou tipografia que já existam e sejam necessárias aos mínimos definidos.

### Revisão contra padrões genéricos

- O fundo não é creme quente com acento terracota; o papel permanece esverdeado e o acento é ocre de marcação de campo.
- O destaque não é um número grande com rótulo pequeno; é o mapa e o que ele permite observar.
- Os conteúdos não são cartões idênticos: uso de faixa, rail, folha inferior e lista semântica conforme a largura.
- O monoespaçado aparece só em coordenadas, medidas, datas, escala e identificadores reais.
- Não há gradiente decorativo, ícone comprado, foto de banco de imagens ou pseudo-gráfico sem dado.
- O movimento de abertura da folha inferior respeita `prefers-reduced-motion`.

## Escopo funcional

1. Ajustar `.app-shell`, `.sidebar` e navegação para desktop, tablet e celular sem perder acesso às rotas.
2. Corrigir overflow das recomendações em 360 px e 1024 px com CSS local e semântica preservada.
3. Reorganizar o painel de contexto do mapa em rail e folha inferior, mantendo geometria e ações existentes.
4. Posicionar chips de camada e zoom com alvos generosos e hierarquia dependente de zoom.
5. Ajustar tipografia da landing, `SurveySheet.tsx` e `ProcessTrail.tsx` para os mínimos definidos.
6. Registrar capturas antes e depois, criar testes de interface e atualizar plano, README do frontend e índice de documentação.

## Fora de escopo

- Mudanças em `POST /api/v1/properties`, validação topológica da API ou contrato de erro da AGD-057.
- Novos campos de propriedade, elementos, indicadores ou alertas.
- Autenticação, permissões, cadastro de usuário e seed.
- Integração com imagens externas, sensores, modelos de IA, Spark ou Sedona.
- Afirmações de diagnóstico, produtividade, rotina sanitária ou regularização.

## Verificação

- `npm --prefix apps/web run lint`, `npm --prefix apps/web run typecheck`, `npm --prefix apps/web run test` e `npm --prefix apps/web run build`.
- `make lint`, `make typecheck` e `make test` com o ambiente Python do projeto.
- `docker compose --env-file .env -f infra/docker-compose.yml config -q`.
- Testes de interface para shell, sidebar, recomendações, landing e painel de contexto em 360 px e 1024 px.
- Capturas antes e depois obtidas por Playwright sobre `http://127.0.0.1:3002`, com fingerprint do dev server conferida.
- Conferência manual de foco visível, alvos de toque, ausência de rolagem horizontal e legibilidade dos estados de observação.
- Se algum comando ou conferência visual não puder ser executado, registrar explicitamente o que não foi verificado.

## Resoluções do builder check

- **Dependências:** nenhuma nova dependência é necessária; React, TypeScript, CSS e MapLibre já atendem à mudança.
- **API e dados:** nenhum endpoint, migração ou modelo é alterado; a correção da AGD-057 permanece em branch separada.
- **Responsividade:** o breakpoint atual de `900px` é suficiente como base, mas as capturas em 360 px e 1024 px são a prova de aceite, não a regra CSS isolada.
- **Tipografia:** os mínimos de `12px` e `14px` são decisão deste scaffold para substituir compressão ilegível, sem alterar a família tipográfica.
- **Mapa e zoom:** a hierarquia por zoom usa dados e controles já existentes; nenhuma inferência nova é introduzida.
- **Linguagem:** estados e recomendações continuam dizendo o que foi observado e o que precisa de validação, sem prometer diagnóstico ou regularização.
- **Evidência:** capturas com `file://` são inválidas; a verificação visual depende do servidor de desenvolvimento local e da fingerprint esperada.
