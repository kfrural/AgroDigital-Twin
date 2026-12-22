from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from agrodigital.config import get_settings
from agrodigital.routers import (
    alerts,
    auth,
    car_audit,
    climate,
    credit_risk,
    crop_prediction,
    dashboard,
    elements,
    export_geojson,
    health,
    indicators,
    internal,
    land_cover,
    ndvi,
    processing,
    properties,
    prospects,
    rag,
    sentinel,
    spectral,
    terrain,
)

settings = get_settings()
app = FastAPI(title=settings.project_name, version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(health.router)
app.include_router(prospects.router, prefix=settings.api_v1_prefix)
app.include_router(auth.router, prefix=settings.api_v1_prefix)
app.include_router(car_audit.router, prefix=settings.api_v1_prefix)
app.include_router(properties.router, prefix=settings.api_v1_prefix)
app.include_router(export_geojson.router, prefix=settings.api_v1_prefix)
app.include_router(elements.router, prefix=settings.api_v1_prefix)
app.include_router(indicators.router, prefix=settings.api_v1_prefix)
app.include_router(climate.router, prefix=settings.api_v1_prefix)
app.include_router(credit_risk.router, prefix=settings.api_v1_prefix)
app.include_router(crop_prediction.router, prefix=settings.api_v1_prefix)
app.include_router(dashboard.router, prefix=settings.api_v1_prefix)
app.include_router(land_cover.router, prefix=settings.api_v1_prefix)
app.include_router(ndvi.router, prefix=settings.api_v1_prefix)
app.include_router(sentinel.router, prefix=settings.api_v1_prefix)
app.include_router(spectral.router, prefix=settings.api_v1_prefix)
app.include_router(internal.router, prefix=settings.api_v1_prefix)
app.include_router(alerts.router, prefix=settings.api_v1_prefix)
app.include_router(terrain.router, prefix=settings.api_v1_prefix)
app.include_router(processing.router, prefix=settings.api_v1_prefix)
app.include_router(rag.router, prefix=settings.api_v1_prefix)
