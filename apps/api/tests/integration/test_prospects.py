from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.main import app
from agrodigital.models import User

pytestmark = pytest.mark.integration


@pytest.fixture
def client(db_session: Session) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db_session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_create_prospect_normalizes_email_and_phone(client: TestClient) -> None:
    response = client.post(
        "/api/v1/prospects",
        json={
            "name": "Ana Silva",
            "email": "Ana.Silva@Example.COM",
            "phone": "(31) 99999-1234",
            "consent": True,
        },
    )
    assert response.status_code == 201
    assert response.json()["email"] == "ana.silva@example.com"
    assert response.json()["phone"] == "31999991234"
    assert response.json()["consent_at"] is not None


def test_create_prospect_rejects_duplicate_email(client: TestClient) -> None:
    payload = {
        "name": "Ana",
        "email": "ana@example.com",
        "phone": "31999991234",
        "consent": True,
    }
    assert client.post("/api/v1/prospects", json=payload).status_code == 201
    second = client.post("/api/v1/prospects", json={**payload, "name": "Outra Ana"})
    assert second.status_code == 409
    assert "pré-registro" in second.json()["detail"]


def test_create_prospect_requires_consent(client: TestClient) -> None:
    response = client.post(
        "/api/v1/prospects",
        json={
            "name": "Ana",
            "email": "ana@example.com",
            "phone": "31999991234",
            "consent": False,
        },
    )
    assert response.status_code == 422


def test_create_prospect_rejects_short_phone(client: TestClient) -> None:
    response = client.post(
        "/api/v1/prospects",
        json={
            "name": "Ana",
            "email": "ana@example.com",
            "phone": "12345",
            "consent": True,
        },
    )
    assert response.status_code == 422


def test_normalize_phone_accepts_brazilian_formats() -> None:
    from agrodigital.routers.prospects import normalize_phone

    assert normalize_phone("(31) 99999-1234") == "31999991234"
    assert normalize_phone("+55 31 9999-1234") == "553199991234"


def test_create_prospect_does_not_create_user(
    client: TestClient, db_session: Session
) -> None:
    before = db_session.scalar(select(func.count()).select_from(User))
    client.post(
        "/api/v1/prospects",
        json={
            "name": "Ana",
            "email": "ana@example.com",
            "phone": "31999991234",
            "consent": True,
        },
    )
    assert db_session.scalar(select(func.count()).select_from(User)) == before
