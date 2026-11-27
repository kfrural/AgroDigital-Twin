# Guia de verificação por camada

Este guia registra comandos e evidências esperadas para validar a fundação do AgroDigital Twin. Execute os comandos a partir da raiz do repositório, salvo indicação diferente.

## Backend

Comandos:

```bash
make lint
make typecheck
make test
```

Evidências esperadas:

- `make lint`: `ruff check` conclui sem erros.
- `make typecheck`: `mypy` conclui sem erros nos módulos verificados.
- `make test`: `pytest` executa a suíte padrão (`apps/api/tests pipelines/tests`) sem testes de integração e conclui com sucesso.

Observação de ambiente local: quando o ambiente virtual do projeto não estiver no `PATH`, use `PYTHON=/tmp/opencode/venv/bin/python make lint`, `PYTHON=/tmp/opencode/venv/bin/python make typecheck` e `PYTHON=/tmp/opencode/venv/bin/python make test`.

## PostGIS/GIS

Comandos:

```bash
docker compose -f infra/docker-compose.yml up -d db
PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests pipelines/tests -m integration
PYTHONPATH=apps/api/src:pipelines /tmp/opencode/venv/bin/python -m pytest apps/api/tests pipelines/tests -m "integration or not integration"
```

Evidências esperadas:

- `docker compose ... up -d db`: serviço `db` ativo e saudável (`postgis/postgis:16-3.4`).
- `pytest ... -m integration`: testes de integração com PostGIS real passam, incluindo validação de SRID 4326 e preenchimento territorial simulado no cadastro.
- `pytest ... -m "integration or not integration"`: suíte completa executa testes de integração e não integração, com resultado esperado de 26 testes aprovados.

Dados simulados e ressalvas:

- O território de referência usado nos testes e no serviço territorial é simulado e deve permanecer rotulado como simulado nos dados de origem (`apps/api/src/agrodigital/data/municipalities_mg.geojson`, `apps/api/src/agrodigital/data/fiscal_modules.json`).
- A configuração canônica do Compose expõe PostgreSQL/PostGIS na porta `5432`. Neste host, a porta `5432` estava ocupada por projeto alheio durante validações locais anteriores; a validação local usou `15432`. Ao reproduzir localmente, mantenha o Compose canônico como referência e ajuste apenas o mapeamento de porta do ambiente, sem alterar credenciais reais no repositório.

## Airflow

Comandos:

```bash
docker compose -f infra/docker-compose.yml up -d worker
docker compose -f infra/docker-compose.yml exec -T worker airflow dags list
```

Evidências esperadas:

- `docker compose ... up -d worker`: serviço `worker` ativo com Airflow LocalExecutor e dependências `db` e `minio` saudáveis.
- `airflow dags list`: DAGs `ingest_sentinel`, `update_climate` e `compute_indicators` aparecem registradas.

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
