# AGD-050 - Alternar mapa entre ruas e imagem de satélite

## Intenção

Permitir que o usuário alterne a base cartográfica do mapa entre ruas e imagem de satélite sem perder a posição da câmera, a geometria carregada, o desenho em andamento ou o resultado de uma busca. A imagem de satélite é uma camada de observação; não substitui validação de propriedade, diagnóstico sanitário ou regularização ambiental.

## Objetivos

- Oferecer um controle visível e acessível com duas opções: `Ruas` e `Satélite`.
- Manter uma única instância do mapa durante a alternância.
- Preservar overlays: propriedades, rascunho de polígono e marcador da busca.
- Declarar atribuição da fonte da imagem de satélite.

## Não objetivos

- Baixar, processar ou cachear imagens no backend.
- Adicionar chave de API obrigatória.
- Alterar SRID, geometria ou cálculo de área.
- Afirmar qualquer condição agronômica a partir da imagem.

## Restrições

- Seguir `AGENTS.md`: português na documentação, identificadores em inglês, sem comentários no código.
- O frontend já usa MapLibre GL e um estilo raster OpenStreetMap por padrão; `VITE_MAP_STYLE_URL` pode substituir o estilo.
- Toda sugestão automática precisa de origem; a camada de satélite deve exibir atribuição.
- Nenhuma dependência nova de runtime.
- Testes com MapLibre mockado; nenhum teste depende de rede.

## Abordagens consideradas

1. **Trocar o estilo inteiro com `map.setStyle()` ao alternar.** Simples de implementar, mas exige reconstruir todas as sources e layers e pode piscar o mapa. Rejeitada porque aumenta o risco de perder o rascunho e o marcador.
2. **Manter duas fontes raster no mesmo estilo e alternar `visibility`.** Preserva a instância do mapa, a câmera e as overlays. É a abordagem escolhida.
3. **Usar um estilo vetorial com chave de API.** Dá mais controle sobre rótulos, mas cria dependência de credencial e configurabilidade fora do escopo. Rejeitada.

`Decisão adotada para este scaffold: adicionar uma source raster de satélite ao estilo carregado e alternar a visibilidade dessa camada e das camadas base existentes por `setLayoutProperty`.` Motivo: funciona tanto com o estilo padrão quanto com um estilo configurado por `VITE_MAP_STYLE_URL`, mantendo as overlays intactas.

`Decisão adotada para este scaffold: usar a imagem global da Esri com URL configurável por `VITE_SATELLITE_TILE_URL` e sem chave obrigatória.` Motivo: há cobertura mundial e atribuição conhecida; nenhuma credencial precisa entrar no repositório.

## Desenho

- `apps/web/src/lib/mapConfig.ts` exporta `SATELLITE_SOURCE_ID`, `SATELLITE_LAYER_ID`, a URL padrão e a atribuição da Esri.
- `MapCanvas` adiciona a source e a layer de satélite no evento `load`, inserindo a layer abaixo das camadas base existentes.
- Os IDs das camadas base presentes antes da inserção são guardados em refs.
- No estado inicial, `Ruas` mantém as camadas base visíveis e a camada de satélite oculta.
- Ao selecionar `Satélite`, a camada de satélite fica visível e as camadas base ficam ocultas; ao voltar para `Ruas`, a operação é invertida.
- O controle usa `aria-pressed` e permanece fora da área de desenho do mapa.
- A geometria e o marcador continuam pertencendo a sources separadas e não sofrem `setData` na alternância.

## Critérios de aceite

- O controle `Ruas`/`Satélite` está presente no card do mapa.
- Alternar para `Satélite` requisita tiles da URL configurada e esconde as camadas base.
- Alternar para `Ruas` restaura as camadas base e esconde o satélite.
- A instância do mapa não é removida ou recriada durante a alternância.
- Propriedades, rascunho e marcador da busca continuam visíveis após a alternância.
- Testes de lint, tipagem, unidade e build passam sem rede.
