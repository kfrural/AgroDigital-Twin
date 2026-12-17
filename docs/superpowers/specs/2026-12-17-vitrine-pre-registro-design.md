# Vitrine do sistema e pré-registro — design doc

> **For agentic workers:** implementar via plano task-by-task a ser criado em `docs/superpowers/plans/`.

**Data:** 2026-12-17
**Issue:** AGD-072
**Status:** aprovado em 2026-12-17

## Objetivo

Transformar a landing em vitrine comercial para um público de inovação: uma aba “Conheça o sistema” que mostra, com capturas da interface real, o que a plataforma já faz com uma propriedade simulada — perímetro, elementos, desenho técnico, camadas, terreno, análise, observações e exportação GeoJSON. No lugar de “Criar conta”, o visitante encontra “Pré registro”: nome, e-mail e telefone/WhatsApp guardados em uma tabela de possíveis clientes, sem criar usuário nem senha.

A vitrine precisa despertar curiosidade sem prometer o que não existe: cada captura é identificada como simulação e cada texto distingue o que está disponível agora do que só está previsto na proposta.

## Por que agora

A landing atual explica o produto com SVG autoral e texto, mas não mostra a aplicação. Para venda em ambiente de inovação, a decisão é influenciada pelo que se vê funcionando. Ao mesmo tempo, “Criar conta” antecipa um compromisso que o visitante talvez não queira assumir; o pré-registro reduz essa fricção e cria uma lista de contatos qualificados.

O cadastro real permanece intacto para quem já decide entrar: `/cadastro` e `/login` não mudam de comportamento.

## Metas

- Acrescentar uma seção navegável “Conheça o sistema” à landing, com abas acessíveis por teclado e leitor de tela.
- Usar capturas reais das telas autenticadas, alimentadas por dados simulados determinísticos, rotuladas como `simulado` na própria vitrine.
- Mostrar no mínimo sete quadros: perímetro e medidas, inventário de elementos, desenho técnico, camadas e terreno, análise e relatório, observações com rastreabilidade, exportação GeoJSON.
- Trocar os três rótulos “Criar conta” por “Pré registro” em cabeçalho público, herói e faixa final, apontando para `/pre-registro`.
- Criar `POST /api/v1/prospects`, público, com validação de nome, e-mail e telefone/WhatsApp, persistido em tabela dedicada.
- Garantir que o pré-registro não cria `User`, não emite token e não altera a sessão atual.
- Atualizar documentação de API, LGPD, produto e plano; manter verificações verdes.

## Não metas

- Redesenhar as telas autenticadas ou alterar regras de domínio, geometria e indicadores.
- Transformar o pré-registro em cadastro, login ou recuperação de senha.
- Enviar e-mail, SMS ou mensagem automática de confirmação.
- Prometer detecção automática de casa, lago, lavoura ou curral, diagnóstico, produtividade, rotina sanitária ou regularização ambiental.
- Usar fotos de terceiros, dados de produtores reais ou arquivos de fonte versionados.

## Abordagens consideradas

1. **Abas na landing com capturas reais — escolhida.** A propriedade simulada é semeada por fixtures HTTP determinísticas, a interface real é capturada com Playwright e as imagens são exibidas em abas na própria landing. Convence sem exigir backend em produção e mantém o rótulo de simulação.
2. **Abas com ilustrações SVG autorais.** Mais leve, mas não são capturas da interface e enganariam quem procura evidência do produto.
3. **Página `/explorar` separada.** Mais espaço narrativo, porém mais manutenção e um clique extra para o visitante.

A opção 1 foi escolhida pelo usuário.

## Decisões adotadas para este scaffold

- Decisão adotada para este scaffold: “aba” significa uma seção `id="sistema"` na landing, com `role="tablist"`, abas por botão, painéis por `role="tabpanel"` e navegação por setas; o cabeçalho público ganha o link `Conheça o sistema` para `/#sistema`, mantendo um único header.
- Decisão adotada para este scaffold: as capturas são geradas por um script Playwright que intercepta `/api/v1/*` com fixtures de uma propriedade simulada e navega pelas rotas reais autenticadas; as imagens resultantes são versionadas em `apps/web/public/showcase/` e usadas diretamente pela landing. Isso evita banco, credenciais e dados reais no repositório, e torna a captura repetível.
- Decisão adotada para este scaffold: toda captura recebe sobreposição textual `Simulação — dados gerados para demonstração` e legenda com a origem do quadro; nenhum número exibido é apresentado como resultado real de campo.
- Decisão adotada para este scaffold: o texto das abas distingue o que o MVP executa do que a proposta prevê, usando apenas verbos no presente para recursos existentes e `planejado` para o restante.
- Decisão adotada para este scaffold: `/pre-registro` é pública, fora do shell autenticado, e o envio usa `POST /api/v1/prospects` sem Bearer token; o cliente não grava token nem cria usuário.
- Decisão adotada para este scaffold: a tabela `prospects` tem `id`, auditoria padrão (`AuditMixin`), `name`, `email`, `phone` e `source`; `email` é normalizado para minúsculas e único, e `source` identifica a origem da vitrine.
- Decisão adotada para este scaffold: e-mails repetidos respondem `409` com mensagem em português, sem revelar outros dados do cadastro anterior.
- Decisão adotada para este scaffold: telefone é validado no cliente e no servidor para conter de 10 a 13 dígitos, aceitando formatos brasileiros com DDD e opcionalmente `+55`; caracteres não numéricos são removidos antes da validação.
- Decisão adotada para este scaffold: a página de pré-registro informa a finalidade do contato em uma frase curta e pede confirmação explícita de que a pessoa concorda em ser contatada; a data dessa confirmação é persistida no registro.
- Decisão adotada para este scaffold: prazo de retenção e canal de contato ficam registrados como pendência de política em `docs/architecture/seguranca-lgpd.md`, sem inventar prazo legal.
- Decisão adotada para este scaffold: a paleta, as fontes e o crédito SIPA ao final da página permanecem os atuais; nenhum gradiente, cartão idêntico ou eyebrow redundante é adicionado.

## Sistema visual

### Estrutura da vitrine

| Aba | O que aparece | Texto de apoio |
|---|---|---|
| Perímetro | captura do desenho do polígono na propriedade simulada | Área em hectares e perímetro em metros calculados em projeção métrica. |
| Elementos | captura do inventário com casa, lago, lavoura e curral | Cada elemento tem origem, data, método, confiança e estado de validação. |
| Desenho | captura do visor técnico com folha, escala e rótulos | A leitura da propriedade sai do mapa e vira desenho para impressão. |
| Camadas | captura do mapa com vegetação, água e relevo | Camadas são observações com fonte e data; não substituem vistoria. |
| Análise | captura do painel de comparação e relatório | Números e comparações servem de apoio; a conclusão é do responsável técnico. |
| Observações | captura da lista de sinais com rastreabilidade | NDVI, NDWI e clima são sinais de observação, nunca diagnóstico. |
| Exportação | captura da ação de GeoJSON e do resumo exportável | O dado sai da plataforma com coordenadas e atributos para outro sistema. |

As abas são uma faixa horizontal no desktop e uma lista rolável em telas estreitas, sem overflow em 360 px. O quadro ativo mantém a legenda e o selo de simulação visíveis em todos os tamanhos.

### Pré-registro

A página `/pre-registro` reuse o layout de duas colunas de `/cadastro`: à esquerda, uma frase curta sobre o que acontece depois do contato; à direita, o formulário com nome, e-mail, telefone/WhatsApp, checkbox de contato e botão `Enviar pré-registro`. O sucesso substitui o formulário por confirmação curta e link para `/cadastro` com o texto `Quero criar minha conta agora`. O erro de e-mail repetido aparece inline, em linguagem simples.

### Elementos visuais

- Novo `LandingShowcase.tsx`: seção das abas, com botões ARIA e painéis de imagem.
- Novo `PreRegistrationPage.tsx`: formulário controlado com Zod e chamada ao cliente de prospects.
- Novo `lib/prospects.ts`: cliente HTTP com tratamento de `409` e erro de conexão.
- Novo `prospects.py` em `routers/`, `Prospect` em `models.py`, schemas em `schemas.py` e migration `0003_prospects.py`.
- Novos scripts `scripts/showcase_fixtures.py` e `scripts/capture_showcase.py`: fixtures simuladas, interceptação HTTP e captura das sete telas.
- `PublicHeader.tsx`, `LandingHero.tsx` e `LandingCta.tsx`: rótulos e destinos dos CTAs.
- `landingContent.ts`: textos da vitrine centralizados.
- `app.css`: estilos das abas, do selo de simulação e do formulário de pré-registro.

### Revisão contra padrões genéricos

- As abas não são cartões idênticos com ícones e eyebrow: são uma régua de índices tipográfica com um painel grande de captura.
- A imagem não é decorativa: cada quadro mostra uma tela real com contexto e legenda.
- O acento ocre aparece só na aba ativa e na chamada de pré-registro.
- O monoespaçado fica restrito a coordenadas, medidas e selo de simulação.
- O SVG 3D do herói permanece como visão conceitual; a vitrine é a prova da interface.

## Escopo funcional

1. Seção “Conheça o sistema” na landing com sete abas e capturas versionadas.
2. Cabeçalho, herói e chamada final com “Pré registro” apontando para `/pre-registro`.
3. Rota pública `/pre-registro` com validação e estados de envio, sucesso e conflito.
4. Tabela `prospects`, migration, schema, router e teste de integração da API.
5. Script de captura com dados simulados e legenda explícita.
6. Documentação atualizada: API, LGPD, visão geral, índice de docs, README do frontend, design doc e plano desta issue.

## Fora de escopo

- Mudanças em `/cadastro`, `/login`, mapa, elementos, recomendações ou pipeline.
- Envio de mensagens, integração com CRM ou notificação para a equipe.
- Novo modelo de dados de propriedade, elemento ou indicador.
- Política de retenção definitiva e termo de privacidade completos.

## Verificação

- `npm --prefix apps/web run lint`, `typecheck`, `test` e `build`.
- `make lint`, `make typecheck`, `make test`.
- `docker compose --env-file .env -f infra/docker-compose.yml config -q`.
- Testes de interface para abas, CTAs, formulário de pré-registro e navegação pública.
- Teste de integração da API para criação de prospect, validação, normalização de e-mail e conflito.
- Captura Playwright das sete telas; conferência visual em 1440, 1024, 768 e 360 px, com um único header e crédito SIPA por último.

## Resoluções do builder check

- **Aba versus página:** o usuário pediu “aba”; manter na landing evita uma rota nova e preserva a narrativa de venda em um só lugar.
- **Capturas versus desenho:** capturas reais foram preferidas pelo usuário; a semeadura por interceptação HTTP foi escolhida porque reproduz a interface autenticada sem banco de produção, sem dados de produtores e sem dependência de rede externa.
- **Pré-registro versus cadastro:** o usuário definiu nome, e-mail e telefone/WhatsApp, sem criação de usuário. O endpoint "/auth/register" continua exclusivo da conta real.
- **LGPD:** como a proposta não define base legal para lista de contatos comerciais, registrar consentimento explícito e deixar prazo de retenção como pendência documentada, sem afirmação jurídica nova. O usuário confirmou em 2026-12-17 que o formulário deve ter checkbox de concordância em ser contatado e que a data do consentimento deve ser persistida.
