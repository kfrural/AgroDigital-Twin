import os
from collections.abc import Iterator
from importlib import import_module
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, make_url, text
from sqlalchemy.orm import Session

from agrodigital.db import Base


@pytest.fixture
def db_session() -> Iterator[Session]:
    raw_url = os.environ.get("DATABASE_URL")
    if not raw_url:
        raise RuntimeError("DATABASE_URL é obrigatório para testes de integração")
    url = make_url(raw_url)
    if not url.get_backend_name().startswith("postgresql"):
        raise RuntimeError("DATABASE_URL deve usar um driver PostgreSQL")
    import_module("agrodigital.models")
    schema = f"test_{uuid4().hex}"
    engine = create_engine(
        url,
        pool_pre_ping=True,
        connect_args={"options": f"-csearch_path={schema},public"},
    )
    with engine.begin() as connection:
        connection.execute(text(f'CREATE SCHEMA "{schema}"'))
    try:
        Base.metadata.create_all(engine, checkfirst=False)
        with Session(engine, expire_on_commit=False) as session:
            yield session
    finally:
        with engine.begin() as connection:
            connection.execute(text(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE'))
        engine.dispose()
