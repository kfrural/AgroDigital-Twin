from __future__ import annotations

from collections.abc import Iterator
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from agrodigital.config import Settings, get_settings
from agrodigital.db import get_db
from agrodigital.models import User
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import TerrainSnapshotRead
from agrodigital.services.terrain import load_or_refresh_terrain

router = APIRouter(prefix="/properties", tags=["terrain"])


def get_terrain_client() -> Iterator[httpx.Client]:
    with httpx.Client() as client:
        yield client


@router.get("/{property_id}/terrain", response_model=TerrainSnapshotRead)
def get_terrain(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    client: httpx.Client = Depends(get_terrain_client),
) -> dict[str, object]:
    property_ = get_owned_property(property_id, session, current_user)
    return load_or_refresh_terrain(property_, session, settings, client)
