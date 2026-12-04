# AGD-060 - Enquadramento e camadas geográficas no mapa e no desenho

## Intenção

Fazer o mapa abrir na propriedade selecionada e transformar o visor de desenho em uma leitura geográfica completa da propriedade, usando os dados já disponíveis na API: perímetro, elementos internos, vegetação, água e amostras de topografia.

## Objetivos

- Enquadrar automaticamente o mapa na geometria da propriedade selecionada.
- Na galeria/dashboard, enquadrar o conjunto de propriedades visíveis.
- Preservar o foco por geocodificação quando o usuário pesquisar um local.
- Desenhar vegetação e água no visor técnico com a mesma projeção do perímetro.
- Desenhar as amostras de elevação com escala de cor, rótulos e resumo de relevo.
- Expor controles de camadas no desenho: vegetação, água e topografia.
- Deixar os vértices do perímetro ocultos por padrão, com opção explícita de mostrar/ocultar.
- Mostrar legenda, contagens, fontes, limitações e estado dos dados de terreno.
- Não interpolar curvas de nível nem inventar valores além das amostras observadas.

## Não objetivos

- Ampliar a malha de elevação no backend nesta entrega.
- Adicionar novas fontes externas, dependências ou modelos de IA.
- Calcular declividade, produtividade, diagnóstico ou risco.
- Alterar o contrato do endpoint de terreno.

## Abordagens consideradas

- **Curvas de nível interpoladas**: visual mais rico, mas exigiria malha densa e introduziria relevo não observado. Rejeitada.
- **Somente repetir o painel de terreno**: simples, mas não atende ao pedido de desenhar os dados no local. Rejeitada.
- **Camadas geográficas sobre as amostras existentes**: escolhida. Usa exclusivamente pontos e feições retornados pela API, com estado explícito de ausência ou indisponibilidade.

## Experiência

### Mapa

- Ao carregar uma propriedade, o mapa enquadra o perímetro e seus elementos.
- No dashboard, o mapa enquadra todas as propriedades disponíveis.
- Se houver `focusLocation`, o foco por busca continua tendo prioridade.
- Não há reenquadramento automático depois que o usuário interage com o mapa.

### Desenho

O visor mantém zoom, pan, escala, norte, grade, filtros de elementos e seleção. Passa a incluir:

- vegetação como polígonos, linhas ou pontos em verde, com nome/tipo quando disponível;
- água como polígonos, linhas ou pontos em azul;
- amostras de topografia como pontos coloridos por elevação, com rótulo em metros;
- legenda de elevação com mínimo, média, máximo e relevo;
- legenda de camadas com contagens;
- estado do terreno, fontes e limitações;
- vértices do perímetro ocultos por padrão, alternáveis pelo controle `Mostrar vértices`.

## Regras

- Nenhum valor é estimado no frontend.
- Se a topografia estiver indisponível, o desenho não cria pontos nem curvas.
- Feições de vegetação/água vazias são exibidas como ausência de feição mapeada, não como falha.
- Dados desatualizados usam o aviso `stale` já existente.
- Geometrias permanecem em SRID 4326; o visor apenas projeta localmente para metros.
- Sem comentários no código; identificadores em inglês; textos em pt-BR.
- Sem novas dependências.
