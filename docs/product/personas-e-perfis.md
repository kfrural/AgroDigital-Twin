# Personas e perfis

## Perfis de usuário

| Persona | Objetivos principais | Necessidades no MVP | Restrições típicas |
|---|---|---|---|
| Produtor familiar / pequeno | Cadastrar propriedade, entender território, acompanhar áreas básicas | Cadastro simples, mapa, camadas, poucos campos obrigatórios | Conectividade limitada, menor familiaridade técnica |
| Produtor médio | Organizar talhões/pastagens, comparar áreas, acompanhar histórico | Cadastro de elementos, painel, indicadores básicos futuros | Precisa equilibrar operação e registro |
| Gestor de grande propriedade | Visão agregada, múltiplas áreas e usuários | Estrutura multiusuário/organização (evolução), camadas e inventário | Volume de dados e governança de acesso |
| Técnico/consultor/cooperativa | Apoiar produtores, revisar mapas e cadastros | Acesso autorizado, rastreabilidade de origem/edição | Permissões e privacidade por propriedade |

## Classificação territorial de referência

A classificação territorial usa área calculada do polígono e módulos fiscais INCRA por município.

| Classificação | Critério |
|---|---|
| Pequena propriedade | Área entre Fração Mínima de Parcelamento e 4 módulos fiscais |
| Média propriedade | Mais de 4 até 15 módulos fiscais |
| Grande propriedade | Mais de 15 módulos fiscais |

Observações:
- Módulo fiscal varia por município; classificação depende da localização municipal.
- Classificação territorial não equivale a enquadramento de agricultor familiar (Lei nº 11.326/2006).
- A plataforma deve apresentar resultado como referência informativa.

## Perfil operacional

O cadastro deve aceitar múltiplas atividades na mesma propriedade.

| Categoria | Exemplos |
|---|---|
| Agrícola | Agricultura anual, fruticultura, cafeicultura, horticultura, silvicultura, agroflorestal |
| Pecuária | Leiteira, corte |
| Outras | Apicultura, piscicultura, outras atividades |

Decisão adotada para este scaffold: o perfil operacional será um conjunto de tags de atividade e atributos opcionais (área produtiva aproximada, infraestrutura, mão de obra, nível de gestão), porque a proposta lista campos, mas não fixa esquema fechado.

## Adaptação funcional por escala

| Escala | Prioridade de interface | Funcionalidades esperadas |
|---|---|---|
| Pequena | Simplicidade, formulários curtos, linguagem acessível | Cadastro, talhões/instalações, alertas básicos, histórico básico |
| Média | Comparação e histórico | Múltiplos talhões, indicadores, planejamento operacional |
| Grande | Visão agregada e governança | Múltiplas unidades, usuários/perfis, análises avançadas, integrações |

A adaptação deve ocorrer por configuração/priorização de UI, não por bloqueio artificial de capacidades.

## Permissões (scaffold)

Decisão adotada para este scaffold: usar papéis `owner`, `manager`, `editor`, `viewer`, porque a proposta cita múltiplos usuários e níveis de acesso sem definir matriz detalhada.

| Papel | Capacidades típicas |
|---|---|
| owner | Gerencia propriedade, usuários, compartilhamento e exclusão |
| manager | Gerencia cadastro operacional e configurações não destrutivas |
| editor | Cria/edita elementos e registros operacionais |
| viewer | Visualiza mapas, indicadores e relatórios |

## Referências

- [Visão geral](visao-geral.md)
- [Fluxos](fluxos.md)
- [Segurança e LGPD](../architecture/seguranca-lgpd.md)
