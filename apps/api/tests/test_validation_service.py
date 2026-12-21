import pytest

from agrodigital.services.validation import (
    ValidationTransitionError,
    validate_transition,
)


def test_confirm_pending_suggestion() -> None:
    validate_transition("pending_confirmation", "confirmed", set())


def test_reject_pending_suggestion() -> None:
    validate_transition("pending_confirmation", "rejected", set())


def test_correct_pending_suggestion_with_change() -> None:
    validate_transition("pending_confirmation", "corrected", {"geometry"})


def test_validation_rejects_correction_without_change() -> None:
    with pytest.raises(ValidationTransitionError, match="alterar"):
        validate_transition("pending_confirmation", "corrected", set())


def test_validation_rejects_confirmation_with_changes() -> None:
    with pytest.raises(ValidationTransitionError, match="confirmada sem alterar"):
        validate_transition("pending_confirmation", "confirmed", {"name"})


def test_validation_rejects_already_decided_suggestion() -> None:
    with pytest.raises(ValidationTransitionError, match="pending_confirmation"):
        validate_transition("confirmed", "confirmed", set())


def test_validation_rejects_unknown_status() -> None:
    with pytest.raises(ValidationTransitionError, match="desconhecido"):
        validate_transition("pending_confirmation", "aprovado", set())
