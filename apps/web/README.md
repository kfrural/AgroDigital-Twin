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

O mapa usa `VITE_MAP_STYLE_URL` quando definido. Sem chave de mapa, aplica um estilo de fallback sem dependência de segredo.

## Busca de localização

A busca usa o Nominatim do OpenStreetMap, limitada ao Brasil e ao idioma português. A consulta acontece apenas ao enviar o formulário, com intervalo mínimo de um segundo. O endpoint pode ser trocado por `VITE_GEOCODER_URL`. Os resultados servem apenas para navegar no mapa: não definem o perímetro nem substituem a validação do produtor.
