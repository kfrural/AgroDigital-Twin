from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "territory_elements",
        sa.Column("validated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.execute(
        "UPDATE territory_elements SET validation_status = 'pending_confirmation' "
        "WHERE validation_status = 'pending'"
    )
    op.execute(
        "UPDATE territory_elements SET validation_status = 'confirmed' "
        "WHERE validation_status IN ('validated', 'reviewed')"
    )
    op.create_check_constraint(
        "ck_territory_elements_validation_status",
        "territory_elements",
        "validation_status IN "
        "('pending_confirmation','confirmed','corrected','rejected')",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_territory_elements_validation_status",
        "territory_elements",
        type_="check",
    )
    op.execute(
        "UPDATE territory_elements SET validation_status = 'pending' "
        "WHERE validation_status = 'pending_confirmation'"
    )
    op.execute(
        "UPDATE territory_elements SET validation_status = 'validated' "
        "WHERE validation_status = 'confirmed'"
    )
    op.drop_column("territory_elements", "validated_at")
