"""Endpoint de consulta técnica e regulatória com citações (AGD-077)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import (
    RagDocumentRead,
    RagQueryRequest,
    RagQueryResponse,
)
from agrodigital.services.rag import get_rag_service

router = APIRouter(prefix="/rag", tags=["rag"])


@router.post(
    "/query",
    response_model=RagQueryResponse,
    status_code=status.HTTP_200_OK,
)
def query_knowledge_base(
    payload: RagQueryRequest,
    session: Session = Depends(get_db),
    current_user=Depends(get_current_user),
) -> RagQueryResponse:
    """Consulta o corpus técnico-regulatório com citações e contexto opcional da propriedade."""
    if payload.property_id:
        get_owned_property(payload.property_id, session, current_user)

    result = get_rag_service(session).query(
        query=payload.query,
        property_id=payload.property_id,
        top_k=payload.top_k,
        category=payload.category,
    )
    return RagQueryResponse(
        query=result.query,
        answer=result.answer,
        citations=[
            citation.__dict__
            | {"observed_at": citation.observed_at.isoformat() if citation.observed_at else None}
            for citation in result.citations
        ],
        context=result.context,
        confidence=result.confidence,
        generated_at=result.generated_at,
        method=result.method,
        validation_status=result.validation_status,
        disclaimer=result.disclaimer,
    )


@router.get(
    "/documents",
    response_model=list[RagDocumentRead],
    status_code=status.HTTP_200_OK,
)
def list_documents(current_user=Depends(get_current_user)) -> list[RagDocumentRead]:
    """Lista documentos/corpora disponíveis para consulta."""
    docs = get_rag_service(None).list_documents()
    return [
        RagDocumentRead(
            id=doc.id,
            title=doc.title,
            source=doc.source,
            section=doc.section,
            category=doc.category,
            url=doc.url,
            observed_at=doc.observed_at,
            license=doc.license,
            keywords=doc.keywords,
            simulated=doc.simulated,
        )
        for doc in docs
    ]
