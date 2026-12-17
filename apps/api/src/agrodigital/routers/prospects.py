from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.models import Prospect
from agrodigital.schemas import ProspectCreate, ProspectRead, normalize_phone

router = APIRouter(prefix="/prospects", tags=["prospects"])

__all__ = ["normalize_phone"]


@router.post(
    "",
    response_model=ProspectRead,
    status_code=status.HTTP_201_CREATED,
)
def create_prospect(
    payload: ProspectCreate,
    session: Session = Depends(get_db),
) -> Prospect:
    prospect = Prospect(
        name=payload.name,
        email=str(payload.email).lower(),
        phone=payload.phone,
        source="landing",
        consent_at=func.now(),
    )
    session.add(prospect)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Este e-mail já fez pré-registro.",
        ) from exc
    session.refresh(prospect)
    return prospect
