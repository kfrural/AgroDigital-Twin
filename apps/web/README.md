# AgroDigital Twin Web

Scaffold frontend responsivo para o AgroDigital Twin.

## Stack

- React 18
- TypeScript
- Vite
- MapLibre GL JS
- TanStack Query
- Zod
- Vitest

## Scripts

- `npm run dev` (servidor em `http://localhost:3002`)
- `npm run build`
- `npm run test`
- `npm run lint`
- `npm run typecheck`

## Variáveis de ambiente

- `VITE_API_BASE_URL`
- `VITE_MAP_STYLE_URL`
- `VITE_MAP_API_KEY`
- `VITE_GEOCODER_URL`

`VITE_API_BASE_URL` substitui o padrão `http://localhost:8000/api/v1`; quando a API é servida pelo proxy na porta `18100`, defina `http://localhost:18100/api/v1`. O mapa usa `VITE_MAP_STYLE_URL` quando definido. Sem chave de mapa, aplica um estilo de fallback sem dependência de segredo.

## Gestão de propriedades

O fluxo começa no login com e-mail e senha: o cliente envia o formulário para a API e guarda o `access_token` em `sessionStorage` sob `agrodigital.token`. As chamadas autenticadas usam `Authorization: Bearer <token>`; ao sair, o token é removido.

No cadastro, o produtor desenha um `Polygon` no mapa em SRID 4326, informa nome, atividades e origem da geometria e salva. O backend calcula área em hectares e perímetro em metros em projeção UTM. As atividades enviadas são `agricultura`, `pecuaria`, `mista` e `hortifruti`; rótulos antigos recebidos da API são normalizados para esses códigos na interface.

A listagem consome `GET /properties`, que responde um array simples com filtros `name`, `municipality` e `state` e paginação por `limit`/`offset`, sem envelope de cursor. O detalhe é carregado por id; `PATCH` atualiza metadados e `PUT /properties/{id}/geometry` exige ao menos três vértices, preserva município, UF e módulo fiscal e não cria novas inferências. A edição de vértices reutiliza a instância do MapLibre e suas overlays, sem recriar o mapa. A exclusão é física, restrita ao `owner_id`, e exige duas etapas na interface: abrir a confirmação e confirmar a remoção.

Inferências de território e clima são observações com origem, data, método e estado de validação: não são diagnóstico, laudo, garantia de produtividade nem regularização fundiária. Dados territoriais de referência podem ser simulados e são identificados como tal. A alternância de mapa com imagem de satélite (AGD-050) está em PR separado e não integra esta branch.

Pendência de integração observada na verificação: o helper de login envia `POST {VITE_API_BASE_URL}/token`, enquanto a API expõe `POST /auth/token`. Os testes web mockam essa chamada; a integração ponta a ponta do login pela interface depende de alinhar os caminhos.

## Busca de localização

A busca usa o Nominatim do OpenStreetMap, limitada ao Brasil e ao idioma português. A consulta acontece apenas ao enviar o formulário, com intervalo mínimo de um segundo. O endpoint pode ser trocado por `VITE_GEOCODER_URL`. Os resultados servem apenas para navegar no mapa: não definem o perímetro nem substituem a validação do produtor.
