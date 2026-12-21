from __future__ import annotations

from typing import Literal

TargetStatus = Literal["confirmed", "corrected", "rejected"]
TARGET_STATUSES = frozenset({"confirmed", "corrected", "rejected"})


class ValidationTransitionError(ValueError):
    pass


def validate_transition(
    current_status: str,
    target_status: str | TargetStatus,
    changed_fields: set[str],
) -> None:
    if target_status not in TARGET_STATUSES:
        raise ValidationTransitionError(
            f"Status de validação desconhecido: {target_status}."
        )
    if current_status != "pending_confirmation":
        raise ValidationTransitionError(
            "Apenas sugestões pending_confirmation podem ser validadas."
        )
    if target_status == "corrected":
        if not changed_fields:
            raise ValidationTransitionError(
                "Correção exige alterar classe, nome ou geometria."
            )
        return
    if changed_fields:
        label = {"confirmed": "confirmada", "rejected": "rejeitada"}[target_status]
        raise ValidationTransitionError(
            f"Sugestão {label} sem alterar classe, nome ou geometria não é permitida."
        )
