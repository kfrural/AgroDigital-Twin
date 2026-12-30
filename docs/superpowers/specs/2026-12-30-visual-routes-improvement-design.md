# Design: refinamento visual e rotas

Data: 2026-12-30

## Decisão adotada para este scaffold

Refinar a interface existente sem trocar a stack: paleta calma em tokens CSS, superfícies planas, marca legível no tema claro, menu lateral sem itens mortos quando nenhuma propriedade está aberta e foco visual nos fluxos já existentes. Sem ícones novos e sem cores vibrantes ou gradientes decorativos nas áreas principais.

## Rotas corrigidas e adicionadas

- `/propriedades` é a galeria canônica logada; `/`, `/painel` e `/dashboard` mantêm compatibilidade.
- Usuário autenticado em `/login`, `/cadastro` ou `/pre-registro` é enviado para `/propriedades` (ou para `next` local válido).
- Aliases curtos: `/entrar`, `/registrar`, `/inicio`, `/perfil`, `/minha-conta`, `/como-funciona`, `/dados`, `/dados-e-limites`.
- Atalhos de propriedade: `/mapa`, `/analise`, `/desenho`, `/relatorio`, todos para as abas do workspace; `/observacoes` para `/recomendacoes`.
- Novas páginas reais: `/ajuda`, `/conta` (via `GET /auth/me`) e `/propriedades/:id/elementos` (índice de todas as categorias).
- Âncoras públicas passaram a usar `Link` do React Router e o `id` duplicado `como-funciona` foi removido da figura da landing.

Justificativa: preservar URLs antigas, reduzir becos em links internos e dar destinos estáveis para ajuda, conta e inventário completo de elementos.
