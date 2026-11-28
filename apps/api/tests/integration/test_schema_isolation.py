import os

import pytest
from sqlalchemy import create_engine, make_url, text

pytestmark = pytest.mark.integration


@pytest.fixture(autouse=True)
def public_users_table():
    raw_url = os.environ.get("DATABASE_URL")
    if not raw_url:
        raise RuntimeError("DATABASE_URL é obrigatório para testes de integração")
    engine = create_engine(make_url(raw_url))
    existing = False
    with engine.begin() as connection:
        existing = connection.scalar(
            text("select to_regclass('public.users') is not null")
        )
        if not existing:
            connection.execute(text("CREATE TABLE public.users (email text)"))
    try:
        yield
    finally:
        if not existing:
            with engine.begin() as connection:
                connection.execute(text("DROP TABLE IF EXISTS public.users"))
        engine.dispose()


def test_integration_schema_contains_metadata_tables(db_session):
    schema = db_session.scalar(text("select current_schema()"))
    tables = set(
        db_session.execute(
            text("select tablename from pg_tables where schemaname = :schema"),
            {"schema": schema},
        ).scalars()
    )
    assert {
        "alerts",
        "data_sources",
        "indicators",
        "properties",
        "territory_elements",
        "users",
    } <= tables
