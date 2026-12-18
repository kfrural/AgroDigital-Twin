COMPOSE := docker compose --env-file .env -f infra/docker-compose.yml
PYTHON ?= python3
AIRFLOW_LOGICAL_DATE ?= 2026-01-01

.PHONY: dev-up dev-down test lint typecheck migrate seed seed-pipeline airflow-smoke

dev-up:
	$(COMPOSE) up -d --build

dev-down:
	$(COMPOSE) down

seed-pipeline:
	mkdir -p /tmp/agrodigital-smoke
	$(COMPOSE) exec -T worker python /opt/airflow/pipelines/scripts/create_simulated_inputs.py --output /opt/airflow/data
	$(COMPOSE) cp worker:/opt/airflow/data/property.geojson /tmp/agrodigital-smoke/property.geojson
	$(COMPOSE) cp worker:/opt/airflow/data/plots.geojson /tmp/agrodigital-smoke/plots.geojson
	$(PYTHON) scripts/seed_pipeline_fixtures.py --inputs /tmp/agrodigital-smoke

airflow-smoke: seed-pipeline
	$(COMPOSE) exec -T worker airflow dags test ingest_sentinel $(AIRFLOW_LOGICAL_DATE)
	$(COMPOSE) exec -T worker airflow dags test update_climate $(AIRFLOW_LOGICAL_DATE)
	$(COMPOSE) exec -T worker airflow dags test compute_indicators $(AIRFLOW_LOGICAL_DATE)

test:
	PYTHONPATH=apps/api/src:pipelines $(PYTHON) -m pytest apps/api/tests pipelines/tests

lint:
	$(PYTHON) -m ruff check apps/api/src apps/api/tests pipelines

typecheck:
	PYTHONPATH=apps/api/src:pipelines $(PYTHON) -m mypy --config-file apps/api/pyproject.toml apps/api/src pipelines/geo

migrate:
	$(COMPOSE) exec -T api alembic upgrade head

seed:
	$(COMPOSE) exec -T db psql -U $${POSTGRES_USER:-agrodigital} -d $${POSTGRES_DB:-agrodigital} -c "INSERT INTO data_sources (id, name, source_type, license, metadata, validation_status) VALUES (gen_random_uuid(), 'Sentinel-2', 'satellite', 'Copernicus open data', '{}'::json, 'pending') ON CONFLICT (name) DO NOTHING;"
