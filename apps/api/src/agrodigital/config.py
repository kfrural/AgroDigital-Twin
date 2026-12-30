from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    project_name: str = "AgroDigital Twin API"
    api_v1_prefix: str = "/api/v1"
    database_url: str = (
        "postgresql+psycopg://agrodigital:agrodigital@localhost:5432/agrodigital"
    )
    jwt_secret: str = "change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    indicator_service_token: str | None = None
    cors_origins: list[str] = [
        "http://localhost:3002",
        "http://localhost:8080",
    ]
    minio_endpoint: str = "http://localhost:9000"
    minio_bucket: str = "agrodigital"
    terrain_elevation_url: str = "https://api.open-meteo.com/v1/elevation"
    terrain_overpass_url: str = "https://overpass-api.de/api/interpreter"
    terrain_http_timeout_seconds: int = 10
    terrain_cache_hours: int = 24
    sentinel_max_cloud_cover: float = 20.0
    ndwi_water_threshold: float = 0.1
    model_dir: str = "/tmp/agrodigital/models"


@lru_cache
def get_settings() -> Settings:
    return Settings()
