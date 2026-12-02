# Guia de verificação por camada

Este guia registra comandos e evidências esperadas para validar a fundação do AgroDigital Twin. Execute os comandos a partir da raiz do repositório, salvo indicação diferente.

## Backend

Comandos:

```bash
source .venv/bin/activate
make lint
make typecheck
make test
```

Evidências esperadas:

- `make lint`: `ruff check` conclui sem erros.
- `make typecheck`: `mypy` conclui sem erros nos módulos verificados.
- `make test`: `pytest` executa a suíte padrão (`apps/api/tests pipelines/tests`) sem testes de integração e conclui com sucesso.

Os exemplos usam `python` do ambiente virtual ativo; substitua `.venv` pelo diretório real do seu ambiente. Se o interpretador do ambiente não estiver no `PATH`, use `PYTHON=<caminho-do-python> make lint`, `PYTHON=<caminho-do-python> make typecheck` e `PYTHON=<caminho-do-python> make test`.

Decisão adotada para este scaffold: usar `.venv` para API/testes e `.venv-airflow` para pipelines/Airflow. Motivo: a API exige `sqlalchemy>=2.0` e o Airflow 2.x exige `sqlalchemy<2.0`; uma única venv não resolve ambas as árvores. Instruções completas em [Execução local e testes](../operations/execucao-e-testes.md).

## PostGIS/GIS

Comandos:

`DATABASE_URL` é obrigatório para os testes de integração e precisa usar um driver PostgreSQL, por exemplo `postgresql+psycopg://agrodigital:change-me@localhost:5432/agrodigital`. A fixture falha com erro explícito se a variável estiver ausente ou apontar para outro banco.

```bash
source .venv/bin/activate
docker compose --env-file .env -f infra/docker-compose.yml up -d db
export DATABASE_URL=postgresql+psycopg://agrodigital:change-me@localhost:5432/agrodigital
PYTHONPATH=apps/api/src:pipelines python -m pytest apps/api/tests pipelines/tests -m integration
PYTHONPATH=apps/api/src:pipelines python -m pytest apps/api/tests pipelines/tests -m "integration or not integration"
```

Evidências esperadas:

- `docker compose ... up -d db`: serviço `db` ativo e saudável (`postgis/postgis:16-3.4`).
- `pytest ... -m integration`: testes de integração com PostGIS real passam, incluindo validação de SRID 4326, preenchimento territorial simulado e sugestões com proveniência; `current_schema()` começa com `test_` em cada teste.
- `pytest ... -m "integration or not integration"`: suíte completa executa testes de integração e não integração, com resultado esperado de 37 testes aprovados.

Dados simulados e ressalvas:

- O território de referência usado nos testes e no serviço territorial é simulado e deve permanecer rotulado como simulado nos dados de origem (`apps/api/src/agrodigital/data/municipalities_mg.geojson`, `apps/api/src/agrodigital/data/fiscal_modules.json`).
- Cada teste de integração cria um schema exclusivo `test_<uuid>` e define `search_path` como `<schema>,public`, permitindo usar PostGIS em `public`. No teardown, apenas esse schema é removido; tabelas compartilhadas não são apagadas.
- Nota local deste host: a porta `5432` estava ocupada por projeto alheio; `POSTGRES_PORT` e `API_PORT` podem ser sobrescritos em `.env`, e o Makefile carrega esse arquivo com `--env-file`. Nenhuma credencial real foi versionada.

## Airflow

Comandos:

```bash
make dev-up
curl -fsS http://localhost:8082/health
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' http://localhost:8082/home
docker compose --env-file .env -f infra/docker-compose.yml exec -T worker airflow dags list
docker compose --env-file .env -f infra/docker-compose.yml exec -T worker airflow dags list-import-errors
make airflow-smoke
```

Evidências esperadas:

- `make dev-up`: serviços ativos e saudáveis, incluindo `db`, `minio`, `api`, `web`, `nginx`, `worker` e `airflow-webserver`; `airflow-init` termina com sucesso antes de `worker` e `airflow-webserver`.
- `curl -fsS http://localhost:8082/health`: resposta HTTP `200` da UI do Airflow, sem sessão.
- `curl ... /home`: redirecionamento `302` para `/login`; login com `AIRFLOW_ADMIN_USERNAME` e a senha do `.env` abre a home.
- `airflow version`: `2.11.2` na faixa `>=2.9,<3`.
- `airflow dags list`: DAGs `ingest_sentinel`, `update_climate` e `compute_indicators` aparecem registradas.
- `airflow dags list-import-errors`: `No data found`.
- `make airflow-smoke`: três execuções terminam com `state=success` e as saídas em `/opt/airflow/data` indicam origem simulada.
- Após login no navegador, `make dev-down` seguido de `make dev-up` mantém a sessão autenticada; o usuário administrador é criado somente quando ausente.
- Metadados do Airflow ficam em `agrodigital_airflow`, separados do banco aplicacional `agrodigital`.
- Detalhes de login, DAGs, insumos simulados e rotação manual de senha em [Operação local do Airflow](../operations/airflow-local.md).

## Frontend

Comandos:

```bash
npm --prefix apps/web run lint
npm --prefix apps/web run typecheck
npm --prefix apps/web run test
npm --prefix apps/web run build
```

Evidências esperadas:

- `lint`: ESLint conclui sem erros.
- `typecheck`: `tsc --noEmit` conclui sem erros.
- `test`: Vitest conclui com testes aprovados.
- `build`: TypeScript e Vite concluem o build; aviso de chunk grande não invalida o build, mas deve ser acompanhado.

## Docs

Comando:

```bash
python3 - <<'PY'
import re
import sys
from pathlib import Path

root = Path.cwd().resolve()
pattern = re.compile(r"\[[^\]]*\]\(([^)]+)\)")
avisos = []
erros = []
for arquivo in sorted(root.glob("docs/**/*.md")) + [root / "README.md"]:
    for destino in pattern.findall(arquivo.read_text(encoding="utf-8")):
        alvo = destino.split("#", 1)[0].strip()
        if not alvo or alvo.startswith(("http://", "https://", "mailto:")):
            continue
        resolvido = (arquivo.parent / alvo).resolve()
        try:
            resolvido.relative_to(root)
        except ValueError:
            erros.append(f"{arquivo.relative_to(root)}: link fora do repositorio: {alvo}")
            continue
        if not resolvido.exists():
            avisos.append(f"{arquivo.relative_to(root)}: alvo ausente: {alvo}")
for aviso in avisos:
    print(f"AVISO: {aviso}")
for erro in erros:
    print(f"ERRO: {erro}")
print(f"avisos={len(avisos)} erros={len(erros)}")
sys.exit(1 if erros else 0)
PY
```

Evidência esperada:

- Saída final `avisos=0 erros=0` e código de saída `0`.

## Board

Comando:

```bash
gh project item-list 13 --owner @me --limit 200
```

Evidências esperadas:

- O comando lista itens do project `AgroDigital Twin`.
- Antes de iniciar trabalho em uma issue, o cartão correspondente deve estar em `Em Andamento`.
- Ao abrir PR, o cartão deve ir para `Revisão`.
- Após merge em `developer`, ou commit direto em `developer` explicitamente autorizado com verificações passando, o cartão deve ir para `Concluído`.
