from agrodigital.config import Settings


def test_default_cors_accepts_frontend_dev_port():
    settings = Settings(_env_file=None)

    assert "http://localhost:3002" in settings.cors_origins
