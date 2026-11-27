# Escopo do MVP

## Objetivo do MVP

Comprovar que a plataforma consegue cadastrar uma propriedade, interpretar parte de seu território e permitir que o produtor construa sua representação digital útil, com elementos automáticos e manuais editáveis.

## Incluído no MVP

| ID | Funcionalidade | Critério mínimo |
|---|---|---|
| MVP-01 | Cadastro de usuário e propriedade | Usuário cria conta e registra propriedade |
| MVP-02 | Mapa interativo | Navegação, zoom e visualização de camadas base |
| MVP-03 | Delimitação manual do perímetro | Desenho de polígono por vértices com edição |
| MVP-04 | Cálculo de área e perímetro | Área em hectares e perímetro calculados após geometria válida |
| MVP-05 | Identificação do município | Município identificado por cruzamento espacial |
| MVP-06 | Classificação territorial de referência | Classificação por módulos fiscais INCRA, informativa |
| MVP-07 | Seleção de atividades produtivas | Múltiplas atividades por propriedade |
| MVP-08 | Integração inicial com satélite/bases | Sentinel-2 e bases geográficas selecionadas, conforme disponibilidade |
| MVP-09 | Identificação preliminar | Sugestões de vegetação, água e construções, com confiança/método quando aplicável |
| MVP-10 | Validação manual | Confirmar, corrigir, editar geometria ou rejeitar sugestão |
| MVP-11 | Cadastro de elementos internos | Talhões, pastagens, instalações e recursos hídricos |
| MVP-12 | Visualização de camadas | Ativar/desativar camadas no mapa |
| MVP-13 | Painel básico | Resumo da propriedade, áreas, atividades, recursos e alertas básicos |

## Fora do escopo do MVP

- Automação física de máquinas ou controle de irrigação.
- Diagnóstico automático de doenças.
- Identificação garantida de culturas específicas.
- Previsão precisa de produtividade.
- Gestão financeira completa ou gestão veterinária completa.
- Certificação fundiária, regularização ambiental ou substituição de CAR/laudos.
- Substituição de assistência técnica.
- Integração obrigatória com equipamentos IoT.
- Processamento distribuído (Spark/Sedona) antes de validação de volume.

## Critério de sucesso

Um usuário consegue cadastrar uma propriedade e obter uma representação digital útil, com elementos automáticos e manuais editáveis.

## Dependências do MVP

- Fontes de dados acessíveis e com licença compatível.
- Banco geográfico com suporte a geometrias e cálculos espaciais.
- Pipeline assíncrono para processamento inicial.
- Definição de ambiente de homologação para testes de desempenho.

## Riscos de escopo

| Risco | Mitigação |
|---|---|
| Excesso de funcionalidades antes de validar cadastro/mapa | Congelar MVP-01 a MVP-13 como limite de entrega |
| Expectativa de precisão legal/diagnóstica | Mensagens explícitas de limitação em UI e API |
| Qualidade variável de imagens por nuvem/resolução | Validação manual e rastreabilidade de fonte/data |

## Referências

- [Visão geral](visao-geral.md)
- [Fluxos](fluxos.md)
- [Critérios de aceite](../quality/criterios-aceite.md)
- [Roadmap](../roadmap.md)
