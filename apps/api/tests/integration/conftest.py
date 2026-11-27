import os
from collections.abc import Iterator
from importlib import import_module

import pytest
from sqlalchemy import create_engine, make_url
from sqlalchemy.orm import Session

from agrodigital.db import Base


@pytest.fixture
def db_session() -> Iterator[Session]:
    import_module("agrodigital.models")
    url = make_url(os.environ["DATABASE_URL"]).set(host="localhost")
    engine = create_engine(url, pool_pre_ping=True)
    Base.metadata.create_all(engine)
    with Session(engine, expire_on_commit=False) as session:
        yield session
    Base.metadata.drop_all(engine)
    engine.dispose()
