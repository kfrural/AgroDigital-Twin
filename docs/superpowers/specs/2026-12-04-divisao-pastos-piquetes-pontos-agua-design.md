# AGD-061 - Divisão de pastos, piquetes e pontos de água

## Intenção

Estender a experiência da propriedade para incluir o cercamento de pastos, a divisão em piquetes e o registro de pontos de água (lagos, poços, nascentes). Cada novo tipo de área (pastagem, piquete, ponto de água) funcionará de forma análoga às lavouras já existentes, mudando apenas o "tipo" para manter os dados separados e isolados.

## Objetivos

- Permitir ao produtor desenhar cercas de pastos e dividir o terreno em piquetes.
- Permitir marcar e nomear pontos de água (ex.: lago, poço, nascente) com respectiva localização.
- Separar a área do quintal da casa.
- Manter todo o tipo de dado em campo isolado (sem misturar com elementos internos ou topografia).
- A interface deve ser intuitiva, seguindo o mesmo padrão visual das lavouras já implementadas.

## Não objetivos

- Criar novas dependências ou alterar a estrutura de dados existente.
- Mudar o comportamento das lavouras atuais ou dos elementos internos.
- Implementar persistência em banco de dados nesta entrega (os desenhos ficam apenas na interface).

## Abordagem considerada

- **Tipologia de área por "tipo"**: cada cerca, piquete ou ponto de água receberá um `type` (ex.: `'pasture-fence'`, `'paddock'`, `'water-point'`). O visual (cor, ícone, legenda) será definido por esse tipo, igual ao que já acontece com as categorias de elementos (`casa`, `curral`, `lavoura`, `lago`). Isso permite que o frontend trate todos os tipos de forma genérica, mudando apenas a aparência.
- **Integração com o PropertyDrawingViewer**: o componente receberá um prop `areaType?'` que indica que tipo de área está sendo desenhada. Não haverá mudança na estrutura de geometria (continuam sendo `GeoJsonGeometry`), apenas uma mudança de estilo e legenda.
- **Modos de desenho**: toolbar temporária com botões para alternar entre "Desenhar cerca", "Dividir piquete" e "Marcar ponto de água". Quando um modo está ativo, os elementos desenhados terão o `type` correspondente.

## Experiência do Usuário

### Pastagens e Piquetes

- No visor de desenho, aparecerá um novo botão na toolbar: **"Desenhar cerca"** / **"Dividir piquete"**.
- Ao selecionar, o cursor muda e o usuário pode clicar para adicionar vértices, formando um polígono.
- O polígono desenhado terá cor associada ao tipo (ex.: pastagem = verde claro, piquete = laranja).
- Ao terminar de desenhar, o polígono aparecerá no visor com seu `type` identificado na legenda.
- O usuário pode clicar no polígono para ver suas propriedades (type, área, perímetro) em um painel lateral (já existente para elementos).

### Pontos de Água

- Botão **"Marcar ponto de água"** na toolbar.
- Ao clicar no mapa, um ponto é criado no local clicado.
- O ponto terá um `type` `'water-point'` e um campo `name` (livre para o usuário digitar: "Lago São José", "Poço 1", "Nascente da propriedade").
- O ponto aparecerá no visor com um ícone específico e, ao passar o mouse, exibe o nome e o tipo.
- A legenda do terreno mostrará a contagem de pontos de água e permitirá filtrá-los.

### Área do Quintal

- Ao desenhar ao redor da casa (já existente), o usuário pode indicar que aquela região é "área de quintal".
- O polígono terá `type='backyard'` e será desenhado em uma cor distinta (ex.: amarela).
- Caso haja necessidade de separar visualmente, o usuário pode desenhar um polígono interno sobre a casa indicando o quintal.

## Regras

- Cada nova área (pastagem, piquete, ponto de água) será identificada exclusivamente pelo seu `type`. Não haverá sobreposição com os elementos internos (casa, curral, lavoura, lago) definidos anteriormente.
- As geometrias continuam em SRID 4326 e são armazenadas como GeoJSON no frontend (não há persistência de backend nesta entrega).
- O visual (cores, ícones) será definido por um mapa de tipos estático no componente, podendo ser estendido futuramente.
- Não será permitida a edição de áreas já existentes; caso o usuário deseje modificar, deverá apagar e redesenhar.

## Requisitos de Aceite

- [ ] Novo botão **"Desenhar cerca"** na toolbar do `PropertyDrawingViewer`.
- [ ] Ao usar esse modo, os polígonos desenhados recebem `type='pasture-fence'` e são exibidos em cor diferenciada.
- [ ] Novo botão **"Dividir piquete"** funciona de forma análoga, com `type='paddock'`.
- [ ] Novo botão **"Marcar ponto de água"** permite criar pontos com campo `name` livre.
- [ ] Os pontos de água recebem `type='water-point'` e exibem o nome ao passar o mouse.
- [ ] A legenda do desenho mostra a contagem de cada tipo de área.
- [ ] O modo atual pode ser desativado retornando ao modo padrão (perímetro/elementos).

## Tecnologias

- Frontend: React, TypeScript, MapLibre, SVG.
- Componentes: `PropertyDrawingViewer` (já existente), `MapCanvas` (já existente).
- Sem novas dependências.
