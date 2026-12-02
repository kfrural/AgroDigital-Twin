# Identidade visual, jornada pública e cadastro — design doc

> **For agentic workers:** implementar via plano task-by-task a ser criado em `docs/superpowers/plans/`.

**Data:** 2026-11-30
**Issue:** AGD-055
**Status:** proposto

## Objetivo

Tornar a primeira impressão do AgroDigital Twin mais clara e profissional: explicar o que o software faz antes do login, mostrar o ciclo de funcionamento com linguagem simples e permitir que o visitante crie uma conta e entre na aplicação sem depender de usuário criado apenas pela API ou por seed.

A jornada pública passa a ter três movimentos: entender, criar conta, entrar. A aplicação autenticada existente não muda nesta entrega.

## Por que agora

A landing da AGD-054 já estabeleceu identidade própria, mas entrega pouca informação sobre o ciclo do produto e não oferece cadastro. A API já expõe `POST /api/v1/auth/register`; a ausência está na interface e na comunicação. A proposta prevê primeiro acesso com criação de conta, e a documentação atual do frontend afirma o contrário, criando divergência.

## Metas

- Explicar em linguagem acessível como a plataforma transforma o perímetro declarado em uma folha de acompanhamento da propriedade.
- Mostrar o ciclo previsto `Delimitação → Interpretação → Validação → Enriquecimento → Monitoramento → Análise → Apoio à decisão`, marcando o que já existe no MVP e o que é planejado, sem prometer diagnóstico ou produtividade.
- Oferecer cadastro real na interface, com validação, erro claro e retorno ao login.
- Ampliar a identidade visual com elementos autorais, responsivos e acessíveis.
- Manter coerência entre interface, contrato da API e documentação.

## Não metas

- Redesenhar mapa, propriedades, inventário de elementos ou recomendações autenticadas.
- Detectar casa, lago, lavoura ou curral automaticamente a partir de imagem.
- Afirmar diagnóstico, produtividade, rotina sanitária, regularização ambiental ou fundiária.
- Introduzir biblioteca de componentes, ícones pagos, fotos de banco sem licença clara ou novos modelos de dados.
- Alterar o endpoint de cadastro da API; apenas corrigir a documentação divergente.

## Anti-metas

Uma landing bonita, mas vaga, que não deixa claro como o produto funciona. Um cadastro que cria conta sem explicar para que os dados são usados. Uma tela que pareça analytics genérico, com cartões idênticos, gradientes e números decorativos.

## Restrições

- Textos de interface e documentação em português do Brasil; identificadores de código em inglês.
- Sem comentários no código, credenciais reais ou dados de produtores no repositório.
- Fontes já estão versionadas como dependências npm `@fontsource/ibm-plex-sans` e `@fontsource/ibm-plex-mono`, importadas em `apps/web/src/main.tsx`; ilustrações precisam ser próprias ou ter licença e atribuição explícitas.
- Observações de NDVI, NDWI e clima continuam sendo sinais de apoio, nunca diagnóstico.
- A API de cadastro recebe `name`, `email` e `password`; senha de 8 a 128 caracteres; e-mail é normalizado para minúsculas; duplicidade responde `409`.
- O cadastro não retorna token. O fluxo correto é cadastro bem-sucedido, mensagem de confirmação e login.
- A landing precisa funcionar em telas pequenas, com foco visível e respeito a `prefers-reduced-motion`.

## Abordagens consideradas

1. **Jornada pública completa — escolhida.** Reescrever a landing com uma seção “Como funciona”, ampliar a folha de levantamento em SVG autoral, criar `/cadastro` integrado ao endpoint existente e alinhar login, documentação e testes. Maior impacto com risco contido, pois não toca nas telas autenticadas.
2. **Ajuste visual rápido.** Refinar textos, espaçamento e ilustração atual sem nova rota de cadastro. Mais barato, mas deixaria a lacuna funcional pedida pelo usuário.
3. **Redesign integral.** Revisar também painel, sidebar e fichas autenticadas. Mais ambicioso e com risco maior de regressão; não é necessário para o problema desta issue.

A opção 1 foi escolhida porque atende ao pedido sem alterar o que já funciona e mantém o escopo verificável.

## Decisões adotadas para este scaffold

- Decisão adotada para este scaffold: a landing continua em `/` para visitantes sem token; `/cadastro` é pública e `/login` permanece como entrada para quem já tem conta.
- Decisão adotada para este scaffold: após criar conta, o usuário é levado a `/login?registered=1`, onde vê uma confirmação curta; o login continua gerando a sessão em `sessionStorage`.
- Decisão adotada para este scaffold: não há fotos de banco de imagens, MapLibre nem requisição de tiles nas páginas públicas; a ilustração é SVG inline autoral e o ciclo é uma lista semântica com traço decorativo em CSS.
- Decisão adotada para este scaffold: a validação do formulário de cadastro usa Zod, já presente no projeto; nenhuma dependência nova é adicionada.
- Decisão adotada para este scaffold: a seção “Como funciona” apresenta o ciclo previsto pela proposta, com etapas disponíveis no MVP marcadas como `nesta fase` e etapas futuras marcadas como `planejado`; os sete passos formam um traço de campo, não cartões decorativos idênticos.
- Decisão adotada para este scaffold: após revisão, o traço do ciclo é uma lista ordenada semântica com traço decorativo em CSS, não um SVG escalado, para manter texto selecionável, legível em 360 px e com os estados incluídos no nome acessível.
- Decisão adotada para este scaffold: a ajuda inline do cadastro informa apenas que nome, e-mail e senha são usados para criar a conta e acessar as próprias propriedades, que ficam privadas por padrão; sem link, consentimento, política de privacidade ou afirmação legal nova.
- Decisão adotada para este scaffold: as fontes continuam sendo carregadas pelos pacotes npm já instalados; o rodapé registra `Tipografia IBM Plex (SIL OFL)` como atribuição, sem incluir arquivos de fonte no repositório.
- Decisão adotada para este scaffold: o documento `docs/architecture/api.md` será ajustado ao contrato real de `register`, sem alterar a API.

## Sistema visual

### Cor

| Token | Valor | Uso |
|---|---|---|
| `--soil` | `#1D2A22` | texto principal e fundo da navegação pública |
| `--field` | `#2E5D43` | linhas do terreno e ações primárias |
| `--moss` | `#7EA36A` | elementos de observação e apoio |
| `--paper` | `#F7F7F0` | fundo das páginas |
| `--ochre` | `#C08A2E` | marcação de campo e chamada primária |
| `--signal` | `#A8472B` | erro e pendência |

A paleta permanece a da AGD-054. A mudança está no uso: mais contraste entre fundo e conteúdo, traços de campo mais presentes e uma única cor de acento para ações.

### Tipografia

- IBM Plex Sans para títulos, interface e texto corrido, nos pesos 400, 600 e 700.
- IBM Plex Mono apenas para coordenadas, medidas, datas, escala e identificadores da folha.
- Títulos em sentence case. Sem caixa alta decorativa e sem seta apensa em chamadas.
- Medida de leitura alvo: até 62 caracteres por linha.
- Atribuição no rodapé: `Tipografia IBM Plex (SIL OFL)`.

### Layout

A landing abre com uma folha de levantamento maior, à direita, e um bloco de texto à esquerda. O título atual é substituído por `Sua propriedade, organizada em uma folha.` A chamada principal passa a ter duas ações: `Criar minha conta` como primária e `Entrar` como secundária.

A sequência “Como funciona” ocupa uma faixa horizontal no desktop e vertical no celular. Cada passo traz um rótulo discreto e uma frase curta. Os sete marcos são exatamente:

| Marco | Estado | Verbo e frase |
|---|---|---|
| Delimitação | nesta fase | Desenhe o perímetro e veja área e perímetro calculados. |
| Interpretação | planejado | Reconhecer referências e elementos a partir de bases e imagens. |
| Validação | nesta fase | Registre e confirme casa, lago, lavoura e curral. |
| Enriquecimento | planejado | Acrescentar dados de referência com origem e data. |
| Monitoramento | planejado | Acompanhar séries temporais e indicadores observados. |
| Análise | planejado | Comparar mudanças e pontos de atenção no território. |
| Apoio à decisão | nesta fase | Veja sugestões rastreáveis para verificar em campo. |

O inventário manual de casa, lago, lavoura e curral é descrito dentro de `Validação`, não como oitavo marco. O traço que liga os passos é um caminho de campo, não uma linha de timeline genérica.

Abaixo, uma seção “O que fica na folha” retoma casa, lago, lavoura e curral com descrições objetivas. Um bloco “O que é observação” explica que alertas e indicadores vêm de dados com origem, data e método e não substituem diagnóstico ou conferência de campo.

O cabeçalho público mostra marca, `Como funciona`, `Entrar` e `Criar conta`. O rodapé mantém a referência a SRID 4326, adiciona uma linha sobre uso responsável das observações e a atribuição `Tipografia IBM Plex (SIL OFL)`.

### Elementos visuais

- `SurveySheet.tsx`: manter o SVG autoral, ampliar grade, curvas de nível, etiquetas de coordenada, legenda e escala; sem imagem externa.
- Novo `ProcessTrail.tsx`: lista ordenada semântica com sete marcos do ciclo, traço decorativo em CSS, texto curto e rótulo `nesta fase` ou `planejado`; o único movimento de entrada permanece na folha de levantamento.
- Novo `RegisterPage.tsx`: formulário alinhado ao layout do login, com a ajuda `Usamos nome, e-mail e senha para criar sua conta e acessar suas propriedades, que ficam privadas por padrão.`, validação de e-mail e senha, e erro `409` em linguagem simples.
- `LoginPage.tsx`: mensagem de conta criada quando `registered=1`, mantendo o formulário atual.
- `PublicShell.tsx`: navegação pública com âncora para “Como funciona” e link para cadastro.

### Revisão contra padrões genéricos

- O fundo não é creme quente com acento terracota; o papel é esverdeado e o acento é ocre de marcação de campo.
- O destaque não é um número grande com rótulo pequeno; é a folha de levantamento e o caminho do ciclo.
- Os conteúdos não são cartões idênticos: a landing usa faixas, traço de campo e tabela de elementos.
- O monoespaçado aparece só em dados técnicos reais, nunca como rótulo decorativo.
- O movimento é um único entrada da folha, com `prefers-reduced-motion`.

## Escopo funcional

1. Landing pública com chamada clara, dois CTAs, explicação do ciclo, elementos acompanhados e limites das observações.
2. Navegação pública com `Como funciona`, `Entrar` e `Criar conta`.
3. Rota `/cadastro` com formulário controlado, validação local, chamada a `POST /api/v1/auth/register`, tratamento de `409` e redirecionamento para login com confirmação.
4. Cliente de autenticação com função `register` e testes de sucesso, validação e conflito.
5. Login com aviso de cadastro concluído.
6. Documentação atualizada: índice de docs, contrato real de `register`, README do frontend e plano/design doc desta issue.

## Fora de escopo

- Fotos, ilustrações de terceiros ou integração com banco de imagens.
- Mudanças no mapa autenticado, nas categorias de elementos ou nas recomendações.
- Envio de e-mail de confirmação, recuperação de senha ou verificação de conta.
- Novos campos de perfil do produtor.

## Verificação

- `npm --prefix apps/web run lint`, `typecheck`, `test` e `build`.
- `make lint`, `make typecheck`, `make test` com o ambiente Python do projeto.
- `docker compose --env-file .env -f infra/docker-compose.yml config -q` com os placeholders documentados.
- Testes de interface para landing, cadastro, login e navegação pública.
- Testes do cliente `register` para payload, sucesso e conflito.
- Conferência visual manual da landing e do cadastro em desktop e celular; se não houver navegador disponível, registrar o que não foi verificado.

## Resoluções do builder check

- **Finalidade do cadastro e política:** não haverá nova rota de privacidade, link externo, consentimento ou campo adicional. A finalidade será a frase curta definida em `RegisterPage.tsx`, compatível com `docs/architecture/seguranca-lgpd.md`. Isso evita criar uma afirmação legal não aprovada.
- **Etapas do ciclo:** a landing apresentará o ciclo previsto na proposta, mas distinguirá o que já existe no MVP do que está planejado. Isso evita sugerir que monitoramento temporal, enriquecimento automático ou análises avançadas já estejam disponíveis.
- **Fontes:** os pacotes npm fontsource já instalados e importados são suficientes. Não serão versionados arquivos de fonte; a atribuição ficará no rodapé. Isso mantém o plano sem nova dependência e sem arquivos binários novos.
- **Camadas de mapa:** as páginas públicas serão 100% SVG autoral, sem MapLibre, tiles de OSM/Esri ou requisições de rede. Isso remove a necessidade de atribuição de terceiros e mantém testes determinísticos.
- **Sete marcos do ciclo:** os rótulos e frases são os da tabela em `### Layout`; `Análise` fica como `planejado`, `Apoio à decisão` fica como `nesta fase`, e o inventário manual entra em `Validação`. Isso define o conteúdo esperado nos testes da landing.
