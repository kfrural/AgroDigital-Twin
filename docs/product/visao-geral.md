# Visão geral

## Resumo

O AgroDigital Twin é uma plataforma proposta para mapeamento, interpretação e gestão inteligente de propriedades rurais. A solução constrói uma representação geográfica e digital da propriedade a partir de delimitação pelo usuário, imagens de satélite, bases cartográficas, dados ambientais, meteorológicos e informações operacionais fornecidas pelo produtor.

## Problema

Informações territoriais e produtivas rurais costumam estar fragmentadas entre anotações, planilhas, documentos, aplicativos isolados e conhecimento tácito. Isso dificulta visão integrada, acompanhamento histórico, identificação de problemas e planejamento.

## Proposta de valor

- **Conhecimento territorial:** compreender distribuição espacial de áreas produtivas, estruturas, recursos naturais e características físicas.
- **Organização operacional:** centralizar informações de cultivos, pastagens, instalações, recursos hídricos e histórico de manejo.
- **Inteligência aplicada:** gerar indicadores, alertas, análises comparativas e recomendações de apoio à decisão.

A landing pública funciona como vitrine comercial. A seção “Conheça o sistema” (`/#sistema`) apresenta sete quadros com capturas da interface real alimentadas por uma propriedade simulada: perímetro, inventário de elementos, desenho técnico, camadas de terreno, análise, observações e exportação GeoJSON. Cada quadro traz selo de simulação e legenda sobre origem e limites, para mostrar o que o produto já executa sem apresentar números simulados como resultado de campo.

Para quem ainda não quer criar conta, `/pre-registro` coleta nome, e-mail e telefone/WhatsApp com confirmação explícita de contato. O envio usa `POST /api/v1/prospects`, não cria usuário nem sessão; `/cadastro` e `/login` continuam sendo os fluxos reais de acesso. A finalidade registrada é retorno sobre o produto, sem promessa de contato automático.

## Ciclo central

`Delimitação → Interpretação → Validação → Enriquecimento → Monitoramento → Análise → Apoio à decisão.`

## Maturidade do conceito

| Estágio | Descrição | Situação no projeto |
|---|---|---|
| Modelo digital | Representação espacial e descritiva da propriedade | Foco inicial |
| Sombra digital | Atualização com dados externos, observações e registros | Foco inicial |
| Gêmeo digital completo | Integração contínua com modelos calibrados, simulação e retorno/controle | Evolução futura, condicionada a dados e validação |

## Público e abrangência

- **Público-alvo:** pequenos, médios e grandes produtores rurais, propriedades familiares, cooperativas e assistência técnica.
- **Abrangência inicial proposta:** Brasil, com implantação e validação piloto em Minas Gerais.
- **Atividades:** agrícolas, pecuárias e propriedades mistas.

## Princípios de produto

- Começar com valor mínimo: delimitação do perímetro já gera representação inicial.
- Sugestões automáticas são sempre validáveis pelo usuário.
- Não depender de sensores/equipamentos especializados no início.
- Distinguir claramente observação, estimativa, previsão e recomendação.
- Não substituir levantamento topográfico, certificação fundiária, CAR, laudo técnico ou assistência profissional.

## Referências

- [Proposta completa](../../proposta.md)
- [Escopo do MVP](escopo-mvp.md)
- [Visão arquitetural](../architecture/visao-arquitetural.md)
- [Roadmap](../roadmap.md)
