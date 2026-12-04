# AGD-059 - Experiência da propriedade orientada a dados

## Intenção

Reposicionar o produto para que o produtor entre e reconheça imediatamente suas propriedades, escolha uma e trabalhe nela em dois níveis: uma visão de mapa, para contexto, e uma visão de desenho, para inspeção fina. A propriedade deixa de ser uma tela de edição de mapa e passa a ser um dossiê orientado a dados: perímetro, elementos internos, topografia, vegetação mapeada, água mapeada, origem, data, método, confiança e validação.

## Objetivos

- Fazer o login levar a uma galeria de propriedades em cards, com um card explícito de nova propriedade.
- Permitir abrir uma propriedade e alternar entre `Mapa` e `Desenho` sem perder o contexto.
- Mostrar os elementos internos cadastrados pelo produtor (casa, curral, lavoura, lago) por categoria.
- Alimentar a experiência com dados públicos externos de topografia, vegetação e água, sempre com procedência e estado de validação.
- Manter o GeoJSON como formato único de troca para perímetro, elementos e camadas externas.
- Não afirmar diagnóstico, produtividade, regularização ambiental ou condição real não observada.

## Não objetivos

- Substituir levantamento topográfico, laudo ambiental ou sensoriamento remoto especializado.
- Calcular NDVI, NDWI, produtividade ou risco sanitário nesta entrega.
- Integrar sensores físicos, Spark ou modelos de IA complexos.
- Criar dados realistas fictícios sem rótulo de simulação.
- Editar elementos de terceiros; o acesso continua restrito ao proprietário autenticado.

## Anti-objetivos

- Um painel que parece completo porque preencheu lacunas com números inventados.
- Um mapa dominante na entrada que esconde as propriedades cadastradas.
- Uma camada externa sem URL, licença, data de coleta e limitação.
- Um erro de rede que vira "sem vegetação" ou "sem água" em vez de "indisponível".

## Abordagens consideradas

- **Somente dados internos da API**: menor risco e sem rede externa, mas não atende ao pedido de topografia, vegetação e água públicas.
- **Dados simulados rotulados**: demonstra a interface, mas não é uma entrega orientada a dados reais.
- **Fontes públicas com cache e procedência**: escolhida. Usa Open-Meteo Elevation para altitude e OpenStreetMap via Overpass para feições mapeadas de vegetação e água. Falhas e ausências são explícitas. O endpoint externo fica configurável por ambiente.

## Experiência

### Entrada autenticada

`/` mostra:

- cabeçalho com resumo de contagem e área total;
- filtros compactos por nome, município, estado e classe;
- grade de cards de propriedades com nome, localização, área, perímetro, atividades, validação e miniatura GeoJSON do perímetro;
- card final `Nova propriedade`, que abre `/propriedades/nova`.

O mapa deixa de ser o painel principal da entrada. Ele aparece dentro da propriedade, na aba `Mapa`.

### Propriedade

`/propriedades/:id` passa a ser um workspace com cabeçalho e seletor `Mapa | Desenho`.

Esboço:

```text
+--------------------------------------------------------------+
| Fazenda São José        São Geraldo - MG - 17,83 ha           |
| [ Mapa ] [ Desenho ]                     [ Baixar GeoJSON ]   |
+--------------------------------------------------------------+
| mapa de contexto ou desenho técnico com zoom                  |
+--------------------------------------------------------------+
| Topografia | Vegetação mapeada | Água mapeada | Elementos     |
+--------------------------------------------------------------+
```

- `Mapa`: visão de contexto com perímetro, elementos e camadas externas; permite desenhar/editar o perímetro.
- `Desenho`: visor SVG com zoom livre, pan e enquadramento; labels legíveis; seleção de elemento; foco em elemento.
- A escolha da aba fica na URL (`?view=mapa` ou `?view=desenho`) para ser recarregável e compartilhável.
- O botão de download exporta a propriedade e seus elementos; as camadas externas têm seus próprios GeoJSONs no painel.

### Nova propriedade

`/propriedades/nova` reutiliza `PropertyForm` e `MapCanvas` em modo de desenho, com cancelar e criar. O card `Nova propriedade` é o único caminho inicial de criação.

### Elementos internos

- Cada card de elemento mostra categoria, nome, origem, data, método, confiança e validação.
- Ações por categoria continuam em `/propriedades/:id/elementos/:categoria`.
- O produtor só cadastra elementos em propriedade própria, condição garantida pela API.
- Categorias iniciais: casa, curral, lavoura, lago. Categorias desconhecidas aparecem com cor neutra e rótulo original.

## Dados externos

### Endpoint

`GET /api/v1/properties/{property_id}/terrain`

Resposta `TerrainSnapshot`:

```json
{
  "property_id": "uuid",
  "status": "ok | partial | unavailable",
  "generated_at": "2026-12-04T12:00:00Z",
  "sources": [
    {
      "name": "Open-Meteo Elevation",
      "url": "https://api.open-meteo.com/v1/elevation",
      "license": "Open-Meteo terms",
      "fetched_at": "2026-12-04T12:00:00Z",
      "method": "api"
    }
  ],
  "topography": {
    "samples": [{ "longitude": -42.79, "latitude": -20.91, "elevation_m": 402.0 }],
    "min_elevation_m": 402.0,
    "max_elevation_m": 443.0,
    "mean_elevation_m": 422.5,
    "relief_m": 41.0,
    "method": "amostragem de vertices e centroide",
    "validation_status": "observed"
  },
  "vegetation": { "type": "FeatureCollection", "features": [] },
  "water": { "type": "FeatureCollection", "features": [] },
  "limitations": ["OpenStreetMap pode não cobrir toda a propriedade."]
}
```

Regras:

- `topography` só existe quando a chamada de elevação funciona; nunca preencher com zero.
- `vegetation` e `water` são FeatureCollections GeoJSON derivadas de OSM, com `properties.osm_id`, `properties.tags` e `properties.osm_timestamp` quando disponíveis.
- Ausência de feições é diferente de falha: status `ok` com coleção vazia e limitação explicando que não há feição mapeada.
- Falha de um provedor gera `partial`; falha de todos gera `unavailable` com motivo.
- `validation_status` é `observed` para dado público bruto e `derived` para estatísticas calculadas a partir dele.
- Nenhuma conclusão agronômica é derivada.

### Fontes

- **Topografia**: Open-Meteo Elevation API, sem chave, amostrando centroide e vértices do perímetro. Calcula mínimo, máximo, média e desnível. Inclinação média é opcional e, se calculada, deve declarar fórmula e ser rotulada como derivada.
- **Vegetação e água**: OpenStreetMap via Overpass API, com URL configurável em `TERRAIN_OVERPASS_URL`. Consulta por bounding box do perímetro, usando tags de vegetação (`natural=wood`, `natural=scrub`, `landuse=forest`) e água (`natural=water`, `waterway`). Atribuição ODbL obrigatória.
- O endpoint público do Overpass pode ficar saturado. A integração usa timeout curto, uma retentativa e fallback configurável; se continuar indisponível, retorna estado explícito. Para uso intenso, a operação deve apontar para instância própria.

### Cache

- Persistir snapshot em tabela `terrain_snapshots` com `property_id`, `payload` JSONB, `fetched_at` e `expires_at`.
- TTL de 24 horas.
- Ao falhar a atualização, devolver o snapshot anterior com `stale: true` e aviso visível, em vez de apagar o dado.
- Sem snapshot e sem provedor, retornar `unavailable`.

## Arquitetura

### Backend

- Novo serviço `agrodigital/services/terrain.py`: cliente Open-Meteo, cliente Overpass configurável, conversão de elementos OSM para GeoJSON, agregação de topografia, cache.
- Novo router `agrodigital/routers/terrain.py`: rota autenticada e limitada à propriedade do usuário.
- Nova tabela e migração Alembic para `terrain_snapshots`.
- `httpx` já é dependência; não adicionar SDK externo.
- Sem chamadas externas em testes; usar `httpx.MockTransport` ou dependência injetável.
- Timeouts, User-Agent identificável e nenhum segredo no repositório.

### Frontend

- `HomePage` deixa de reexportar `DashboardPage`; passa a ser a galeria.
- `PropertyGallery` e `PropertyCard` novos, com card de nova propriedade.
- `PropertyWorkspace` coordena abas `Mapa` e `Desenho`; a rota usa query string.
- `TerrainPanel` consome `/terrain` via hook `useTerrain`, com estados `loading`, `ok`, `partial`, `unavailable`, `stale`.
- `MapCanvas` recebe camadas adicionais GeoJSON de vegetação e água, com chips de camada.
- `PropertyDrawingViewer` continua sendo o desenho fino; não recalcula projeção a cada pan/zoom.
- Nenhuma dependência nova de UI.

## Acessibilidade

- Abas com `role="tablist"`, `role="tab"`, `aria-selected` e navegação por teclado.
- Cards são links com nome acessível; o card de nova propriedade é um link distinto.
- Estados de carregamento e erro com `role="status"` ou `role="alert"`.
- Cores de categoria sempre acompanhadas de rótulo textual.
- Contraste mínimo e foco visível; manter a correção do botão de cadastro no header.

## Testes

- Backend: sucesso Open-Meteo, sucesso Overpass, OSM para GeoJSON (nó e way), falha parcial, falha total, cache válido, cache expirado, propriedade de outro usuário, não autenticado.
- Frontend: galeria com cards, card nova propriedade, ausência de mapa dominante, alternância de abas, estado de terreno indisponível, renderização de camadas GeoJSON, download.
- Verificação: `make lint`, `make typecheck`, `make test`, testes frontend, build frontend e `docker compose config -q`.

## Processo

- Issue AGD-059 no CSV, GitHub e Project.
- Branch `feature/AGD-059-propriedade-orientada-a-dados` a partir de `developer`.
- Commits com `Refs: AGD-059`.
- Ao final, merge em `developer`, mover card para `Concluído` e apagar a branch.
- Nenhum push para `main`.

## Decisões adiadas

- Provedor persistente para Overpass em produção; nesta entrega fica configurável.
- Cálculo de inclinação média; só entra se a fórmula e a limitação forem exibidas.
- Categorias adicionais de elementos além de casa, curral, lavoura e lago.
