# Design: login local do Airflow

Data: 2026-11-28

## Intenção

Permitir acesso à UI local do Airflow com um usuário administrador definido pelo desenvolvedor, sem versionar a senha.

## Objetivos

- Exigir autenticação na UI do Airflow.
- Criar o usuário administrador durante a inicialização do Compose.
- Manter a senha apenas em `.env`, que é ignorado pelo Git.

## Não objetivos

- Integrar provedor de identidade externo.
- Criar usuários para a API aplicacional.
- Alterar a configuração de autenticação da API FastAPI.

## Restrições

- `.env` já é ignorado pelo repositório; `.env.example` pode conter apenas placeholders.
- `airflow-init` é o único serviço que deve aplicar mutações no metadata database.
- A imagem do Airflow já contém Python e a CLI `airflow users`.

## Abordagens consideradas

1. Criar usuário manualmente com `airflow users create` após subir o stack. Simples, mas não sobrevive a uma recriação do volume e depende de ação manual.
2. Recriar usuário no `airflow-init` a partir de variáveis de ambiente. Idempotente e reproduzível, mas troca o identificador do usuário a cada restart e invalida sessões ativas. Descartada.
3. Criar usuário no `airflow-init` somente quando ele estiver ausente. Idempotente, reproduzível, preserva sessões e mantém a senha fora do repositório. Escolhida.
4. Usar um arquivo de senha montado no container. Evita argumentos de linha de comando, mas adiciona um segundo mecanismo de segredo sem necessidade para o scaffold local.

## Decisão adotada

`airflow-init` executa `airflow db migrate` e depois `infra/airflow/create-admin-user.sh`. O script verifica `airflow users list -o json`, cria o usuário quando ele está ausente e termina sem alterações quando ele já existe. A UI usa `AIRFLOW__WEBSERVER__AUTHENTICATE=True` e `AIRFLOW__WEBSERVER__SECRET_KEY`. A senha real fica somente em `.env`.

`Decisão adotada para AGD-052: não alterar a senha de um usuário existente no restart, porque isso invalida sessões ativas sem necessidade.` A rotação de senha passa a ser operação manual e explícita, feita pela CLI `airflow users reset-password` quando necessário; essa operação também encerra sessões e por isso não é automática.

## Verificação

- `curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' http://localhost:8082/home` responde `302` para `/login`.
- Login com `AIRFLOW_ADMIN_USERNAME` e `AIRFLOW_ADMIN_PASSWORD` abre a home do Airflow.
- `curl -fsS http://localhost:8082/health` continua respondendo sem sessão.
- Após `make dev-down && make dev-up`, o cookie da sessão anterior continua válido, desde que `AIRFLOW__WEBSERVER__SECRET_KEY` e o volume do metadata database não tenham sido alterados.
