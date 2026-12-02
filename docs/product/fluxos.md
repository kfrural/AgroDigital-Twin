# Fluxos principais

## 1. Primeiro acesso e cadastro da propriedade

```text
Cadastro/login
  -> Criar propriedade
  -> Localizar no mapa
  -> Desenhar perímetro
  -> Validar geometria
  -> Calcular área/perímetro
  -> Identificar município
  -> Classificar territorialmente (referência)
  -> Selecionar atividades produtivas
  -> Disparar processamento inicial
```

### Regras

- Geometria inválida bloqueia cálculo e salvamento final.
- Delimitação é referência operacional, não levantamento legal/topográfico.
- Usuário pode registrar origem do desenho (manual, arquivo, levantamento profissional).

## 2. Interpretação automática e validação

```text
Perímetro salvo
  -> Recorte de fontes por bbox/geometria
  -> Processamento (índices/classificação)
  -> Geração de sugestões
  -> Exibição no mapa como pendentes
  -> Usuário: confirmar | corrigir | editar geometria | rejeitar
  -> Atualização de estado de validação
```

### Estados de sugestão

| Estado | Significado |
|---|---|
| `pending_confirmation` | Sugestão gerada, aguarda usuário |
| `confirmed` | Usuário confirmou classe/geometria |
| `corrected` | Usuário alterou classe e/ou geometria |
| `rejected` | Usuário descartou sugestão |

## 3. Cadastro de elementos internos

```text
Selecionar categoria
  -> Desenhar/selecionar geometria (polígono/linha/ponto)
  -> Preencher atributos
  -> Salvar
  -> Registrar origem, responsável e data
  -> Disponibilizar em camadas e painel
```

### Categorias iniciais

- Agrícolas: talhões, lavouras, hortas, pomares, cafezais, cultivo protegido, pousio.
- Pecuárias: pastagens, piquetes, currais, confinamento, ordenha, alimentação, manejo.
- Infraestrutura: galpões, silos, armazéns, estoques, oficinas, residências, estufas, irrigação, energia.
- Recursos hídricos: nascentes, poços, açudes, reservatórios, rios, córregos, canais, bebedouros.
- Ambientais: vegetação nativa, recuperação, APP cadastrada, Reserva Legal informada, restrições.

Na AGD-054, a interface fixa quatro categorias para o inventário inicial: `casa` e `curral` com `Point`, `lago` e `lavoura` com `Polygon`. As categorias são persistidas no campo `category` de `TerritoryElement`, sem nova tabela.

## 4. Monitoramento e alerta (pós-MVP / base no MVP)

```text
Nova observação/imagem/registro
  -> Cálculo de indicador
  -> Comparação com histórico/limiar
  -> Geração de alerta (se aplicável)
  -> Exibição com evidência, confiança e ação sugerida
```

### Estrutura mínima de alerta

- O que foi observado.
- Onde ocorreu.
- Dado/fonte que originou.
- Quando foi observado.
- Grau de confiança.
- Por que merece atenção.
- Verificação/ação possível.

## 5. Fluxo offline/conectividade limitada

Decisão adotada para este scaffold: suportar fila local de edições e sincronização posterior no MVP técnico, porque a proposta exige avaliar conectividade limitada, mas não detalha mecanismo.

```text
Sem conexão
  -> Salvar rascunho local
  -> Marcar operação pendente
  -> Reconectar
  -> Sincronizar
  -> Resolver conflitos (última edição com trilha de auditoria)
```

## Referências

- [Escopo MVP](escopo-mvp.md)
- [API](../architecture/api.md)
- [Modelo de dados](../architecture/modelo-dados.md)
- [Runbook](../operations/runbook.md)
