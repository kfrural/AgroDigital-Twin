# Design doc: busca de localização no mapa

Data: 2026-11-28  
Issue: AGD-049  
Status: aprovado para execução

## Intenção

A proposta descreve que o produtor “pesquisa a localização ou navega até a região desejada” antes de desenhar o perímetro (`proposta.md`, Módulo 1). Hoje o frontend abre o mapa em um centro fixo e oferece apenas navegação e desenho. Esta mudança adiciona uma barra de busca para encontrar uma localização e centralizar o mapa nela.

## Objetivos

- Oferecer uma busca por texto no mapa inicial.
- Retornar resultados com rótulo legível e fonte externa declarada.
- Selecionar um resultado para centralizar o mapa e marcar o ponto encontrado.
- Manter a busca fora da geometria da propriedade: nenhum resultado vira vértice automaticamente.

## Não objetivos

- Não substituir o desenho manual do perímetro.
- Não fazer geocodificação reversa do polígono desenhado.
- Não introspectar dados cadastrais, diagnosticar aptidão ou afirmar regularização fundiária.
- Não criar backend proxy, cache persistente nem chave de API nesta etapa.

## Antiobjetivos

- Apresentar o ponto encontrado como limite da propriedade.
- Ocultar a fonte do resultado ou tratar resultado externo como dado validado pelo produtor.

## Abordagens consideradas

1. **Nominatim do OpenStreetMap direto no navegador (escolhida).** O mapa já usa tiles do OpenStreetMap no fallback; não exige chave nem nova dependência e atende à busca por localização no Brasil. Limitação: serviço público com política de uso e limite de requisições.
2. **API de localidades do IBGE.** Mais institucional e estável para municípios, mas não resolve buscas por endereço ou lugar; exigiria filtro client-side de uma lista grande.
3. **Busca somente nas propriedades cadastradas.** Útil para propriedades já carregadas, mas não atende ao fluxo inicial da proposta, em que o produtor ainda não cadastrou a propriedade.

`Decisão adotada para este scaffold: usar Nominatim do OpenStreetMap, restrito a `countrycodes=br` e `accept-language=pt-BR`, somente para navegação do mapa.` Motivo: é a forma mais direta de cumprir o passo 3 do Módulo 1 sem adicionar chave, backend ou dependência de API paga. Resultados devem ser exibidos como localização aproximada, com fonte declarada e sem efeito sobre a geometria desenhada.

`Decisão adotada para este scaffold: a consulta acontece apenas quando o usuário envia o formulário, nunca por digitação automática, com intervalo mínimo de um segundo entre consultas.` Motivo: a política de uso do Nominatim proíbe autocomplete no cliente e limita o serviço a uma requisição por segundo por aplicação.

## Partes da solução

- `src/lib/geocode.ts`: converte texto em resultados tipados a partir do Nominatim.
- `src/components/LocationSearch.tsx`: formulário acessível, estados de carregamento, vazio e erro, lista de resultados com fonte.
- `src/components/MapCanvas.tsx`: recebe `focusLocation`, centraliza o mapa e mostra um marcador temporário.
- `src/pages/HomePage.tsx`: liga o resultado selecionado ao mapa sem alterar `draftPoints`.
- `src/styles.css`: estilos discretos alinhados à identidade rural existente.

## Restrições

- Sem comentários no código.
- Identificadores em inglês; textos de interface em português do Brasil.
- Sem novas dependências de runtime.
- Sem credenciais no repositório.
- Endpoint configurável por `VITE_GEOCODER_URL`, com padrão no Nominatim.
- Testes com `fetch` e MapLibre mockados; nenhum teste depende de rede.
- Geometrias continuam em `EPSG:4326`; área e perímetro continuam sendo calculados em projeção métrica na API.

## Critérios de aceite

- Digitar pelo menos 3 caracteres e submeter a busca apresenta resultados ou estado vazio; a digitação não dispara consultas.
- Cada resultado mostra rótulo e fonte `OpenStreetMap Nominatim`.
- Falha de rede ou resposta não OK apresenta mensagem de erro sem quebrar a página.
- Selecionar um resultado centraliza o mapa nas coordenadas recebidas.
- O resultado selecionado não entra na contagem de vértices do perímetro.
