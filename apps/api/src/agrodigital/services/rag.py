"""Serviço RAG informativo para consultas técnicas e regulatórias (AGD-077).

Recupera trechos de um corpus local versionado com citações explícitas e contexto
da propriedade. Não gera afirmações fora dos trechos recuperados e nunca emite
diagnóstico, laudo, recomendação de crédito ou orientação de regularização.
"""

from __future__ import annotations

import json
import math
import re
import unicodedata
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from agrodigital.models import Property

DISCLAIMER = (
    "Resposta informativa baseada em trechos do corpus documental da plataforma. "
    "Não substitui consulta ao texto oficial vigente, orientação técnica habilitada "
    "ou análise jurídica. Verifique a fonte citada antes de adotar qualquer medida."
)

STOPWORDS = {
    "a", "o", "e", "de", "do", "da", "em", "no", "na", "para", "com", "por", "que",
    "quais", "qual", "como", "sobre", "uma", "um", "uns", "umas", "ou", "se", "ao",
    "aos", "das", "dos", "nos", "nas", "é", "são", "foi", "pode", "devo", "preciso",
    "me", "minha", "meu", "essa", "esse", "este", "esta", "isso", "haver", "ter",
}

KB_PATH = Path(__file__).resolve().parent.parent / "data" / "knowledge_base.json"


@dataclass
class RagDocument:
    id: str
    title: str
    source: str
    section: str
    category: str
    url: str | None
    observed_at: datetime | None
    license: str
    keywords: list[str]
    text: str
    simulated: bool = False


@dataclass
class RagCitation:
    document_id: str
    title: str
    source: str
    section: str
    url: str | None
    observed_at: datetime | None
    excerpt: str
    score: float


@dataclass
class RagAnswer:
    query: str
    answer: str
    citations: list[RagCitation]
    context: dict[str, Any]
    confidence: float
    generated_at: datetime
    method: str
    validation_status: str = "pending"
    disclaimer: str = DISCLAIMER


def _normalize(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", value)
    ascii_text = decomposed.encode("ascii", "ignore").decode("ascii").lower()
    return re.sub(r"[^a-z0-9\s]", " ", ascii_text)


def _tokenize(value: str) -> list[str]:
    return [word for word in _normalize(value).split() if len(word) > 2 and word not in STOPWORDS]


class RagService:
    def __init__(self, session: Session | None, kb_path: Path | None = None):
        self.session = session
        self.kb_path = kb_path or KB_PATH
        self.documents = self._load_documents()

    def _load_documents(self) -> list[RagDocument]:
        raw = json.loads(self.kb_path.read_text(encoding="utf-8"))
        documents: list[RagDocument] = []
        for item in raw:
            observed = item.get("observed_at")
            documents.append(
                RagDocument(
                    id=str(item["id"]),
                    title=str(item["title"]),
                    source=str(item["source"]),
                    section=str(item["section"]),
                    category=str(item["category"]),
                    url=item.get("url"),
                    observed_at=datetime.fromisoformat(observed.replace("Z", "+00:00")) if observed else None,
                    license=str(item.get("license", "Não informada")),
                    keywords=[str(k) for k in item.get("keywords", [])],
                    text=str(item["text"]),
                    simulated=bool(item.get("simulated", False)),
                )
            )
        return documents

    def list_documents(self) -> list[RagDocument]:
        return self.documents

    def query(
        self,
        query: str,
        property_id: UUID | None = None,
        top_k: int = 4,
        category: str | None = None,
    ) -> RagAnswer:
        corpus = [d for d in self.documents if not category or d.category == category]
        query_tokens = _tokenize(query)
        context = self._property_context(property_id) if property_id else {}

        scored: list[tuple[float, RagDocument]] = []
        for doc in corpus:
            score = self._score(doc, query_tokens)
            if score > 0:
                scored.append((score, doc))
        scored.sort(key=lambda pair: pair[0], reverse=True)
        selected = scored[:top_k]

        citations = [
            RagCitation(
                document_id=doc.id,
                title=doc.title,
                source=doc.source,
                section=doc.section,
                url=doc.url,
                observed_at=doc.observed_at,
                excerpt=self._excerpt(doc.text, query_tokens),
                score=round(score, 4),
            )
            for score, doc in selected
        ]

        if not citations:
            answer = (
                "Não foi encontrado trecho suficientemente próximo no corpus documental "
                "disponível para responder a esta consulta. Tente termos como APP, "
                "Reserva Legal, CAR, ZARC, NDVI, INMET ou crédito rural."
            )
            confidence = 0.0
        else:
            sentences = [f"[{index}] {doc.title} ({doc.source}, {doc.section}): {self._excerpt(doc.text, query_tokens)}"
                         for index, (_, doc) in enumerate(selected, start=1)]
            context_note = ""
            if context:
                context_note = (
                    f" Contexto da propriedade '{context['name']}'"
                    + (f" ({context['municipality']}/{context['state']})" if context.get("municipality") else "")
                    + f", área de {context['area_ha']} ha: os trechos abaixo devem ser confrontados com a legislação "
                    "aplicável ao município e com a situação cadastral real do imóvel."
                )
            answer = (
                f"Trechos relevantes do corpus documental:{context_note}\n\n"
                + "\n\n".join(sentences)
                + "\n\nAs referências numeradas correspondem às citações abaixo."
            )
            top_score = citations[0].score
            confidence = round(min(0.9, 0.35 + min(top_score, 2.0) * 0.2), 2)

        return RagAnswer(
            query=query,
            answer=answer,
            citations=citations,
            context=context,
            confidence=confidence,
            generated_at=datetime.now(timezone.utc),
            method="bm25_lexical_retrieval_local_corpus_v1",
            validation_status="pending",
            disclaimer=DISCLAIMER,
        )

    def _property_context(self, property_id: UUID) -> dict[str, Any]:
        if self.session is None:
            return {}
        property_ = self.session.get(Property, property_id)
        if property_ is None:
            return {}
        return {
            "id": str(property_.id),
            "name": property_.name,
            "municipality": property_.municipality,
            "state": property_.state,
            "area_ha": float(property_.area_ha),
            "fiscal_module_ha": float(property_.fiscal_module_ha) if property_.fiscal_module_ha else None,
            "validation_status": property_.validation_status,
        }

    def _score(self, doc: RagDocument, tokens: list[str]) -> float:
        if not tokens:
            return 0.0
        title_tokens = set(_tokenize(doc.title))
        keyword_tokens = set(_tokenize(" ".join(doc.keywords)))
        text_tokens = _tokenize(doc.text)
        tf: dict[str, int] = {}
        for token in text_tokens:
            tf[token] = tf.get(token, 0) + 1

        avg_len = max(1.0, sum(len(_tokenize(d.text)) for d in self.documents) / max(1, len(self.documents)))
        k1, b = 1.5, 0.75
        score = 0.0
        for token in set(tokens):
            if token in keyword_tokens:
                score += 1.4
            if token in title_tokens:
                score += 1.0
            count = tf.get(token, 0)
            if count:
                docs_with = sum(1 for d in self.documents if token in _tokenize(d.text))
                idf = math.log(1 + (len(self.documents) - docs_with + 0.5) / (docs_with + 0.5))
                bm25 = idf * (count * (k1 + 1)) / (count + k1 * (1 - b + b * len(text_tokens) / avg_len))
                score += bm25
        return score

    def _excerpt(self, text: str, tokens: list[str], max_chars: int = 420) -> str:
        if len(text) <= max_chars or not tokens:
            return text[:max_chars] + ("..." if len(text) > max_chars else "")
        lower = _normalize(text)
        best_pos = 0
        best_hits = 0
        for token in set(tokens):
            pos = lower.find(token)
            if pos >= 0:
                hits = sum(1 for t in set(tokens) if t in lower[pos : pos + max_chars])
                if hits > best_hits:
                    best_hits = hits
                    best_pos = pos
        start = max(0, best_pos - 80)
        end = min(len(text), start + max_chars)
        prefix = "..." if start > 0 else ""
        suffix = "..." if end < len(text) else ""
        return prefix + text[start:end].strip() + suffix


def get_rag_service(session: Session | None) -> RagService:
    return RagService(session)
