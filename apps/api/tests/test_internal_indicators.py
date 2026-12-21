import pytest
from fastapi import HTTPException

from agrodigital.config import Settings
from agrodigital.routers.internal import require_service_token


def test_require_service_token_rejects_missing_and_wrong_token() -> None:
    settings = Settings(_env_file=None, indicator_service_token="segredo-de-teste")

    require_service_token("segredo-de-teste", settings)

    for value in (None, "errado"):
        with pytest.raises(HTTPException) as exc:
            require_service_token(value, settings)
        assert exc.value.status_code == 401
