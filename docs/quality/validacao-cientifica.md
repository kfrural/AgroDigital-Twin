# Validação científica

## Objetivo

Definir como validar indicadores, classificações e modelos antes de apresentá-los como apoio confiável à decisão.

## Princípios

- Separar observação, estimativa, previsão e recomendação.
- Validar por classe, região, época do ano e tamanho de propriedade.
- Não publicar métrica global única sem desagregação.
- Registrar incerteza e limitações.

## Validação por domínio

| Domínio | Método | Dados de referência | Métricas |
|---|---|---|---|
| Classificação de cobertura/uso | Matriz de confusão com amostras rotuladas | Interpretação visual especializada/campo | Precisão, revocação, F1 por classe |
| NDVI/NDWI | Consistência temporal e inspeção visual | Cenas sem nuvem, campo | Correlação qualitativa, taxa de flags |
| Clima | Comparação com estações | INMET/estações locais | MAE, RMSE, viés |
| ETo | Comparar método completo vs alternativo | Dados meteorológicos completos | MAE/RMSE, percentual de lacunas |
| Hídrico | Calibração/validação local | Medições, observações técnicas | Erro, viés, incerteza |
| Relevo/hidrologia | Verificação topológica e de consistência | MDE de referência/campo | Diferenças de declividade/fluxo |

## Protocolo mínimo para modelos de IA

1. Definir classes e critérios de rotulagem.
2. Separar treino/validação/teste por região e período.
3. Avaliar por classe e por contexto (pequena/média/grande propriedade).
4. Documentar dataset, versão, parâmetros e limitações.
5. Exigir revisão humana para classes críticas ou baixa confiança.

## Limites de comunicação

| Resultado | Pode dizer | Não pode dizer |
|---|---|---|
| NDVI baixo | "Redução relativa de vigor vegetal observada" | "Praga/doença confirmada" |
| NDWI alto | "Padrão espectral compatível com água/umidade" | "Reservatório confirmado" sem validação |
| ETo estimada | "Estimativa com método X e limitações Y" | "Medição de campo" |
| Alerta climático | "Condição observada/prevista com fonte/data" | "Perda produtiva garantida" |

## Governança de modelos

Decisão adotada para este scaffold: todo modelo/heurística recebe `model_version`, cartão de modelo curto e status `experimental`, `validado_limitado` ou `aprovado`, porque a proposta exige avaliação, mas não define governança formal.

## Critérios para promover a produção

- Métricas por classe acima do limiar definido no piloto.
- Cobertura mínima de amostras representativas.
- Análise de erro documentada.
- Rastreabilidade completa de dados e código.
- Plano de monitoramento de deriva.

## Referências

- [Dicionário de indicadores](../data/dicionario-indicadores.md)
- [Qualidade e rastreabilidade](../data/qualidade-rastreabilidade.md)
- [ADR 0003](../decisions/0003-ia-incremental-e-validada.md)
