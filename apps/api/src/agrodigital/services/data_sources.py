from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.models import DataSource


def get_or_create_data_source(
    session: Session,
    *,
    name: str,
    source_type: str,
    license_: str,
    acquired_at: datetime,
    version: str,
    metadata_: dict[str, Any],
) -> DataSource:
    source = session.scalar(select(DataSource).where(DataSource.name == name))
    if source is None:
        source = DataSource(
            name=name,
            source_type=source_type,
            license=license_,
            acquired_at=acquired_at,
            version=version,
            metadata_=metadata_,
        )
        session.add(source)
        session.flush()
    return source
