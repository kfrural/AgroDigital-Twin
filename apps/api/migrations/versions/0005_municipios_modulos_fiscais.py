"""adiciona tabelas municipios e modulos fiscais

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-22

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from geoalchemy2 import Geometry

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "municipalities",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            onupdate=sa.func.now(),
            nullable=False,
        ),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column("updated_by", sa.Uuid(), nullable=True),
        sa.Column("code", sa.String(length=20), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("state", sa.String(length=2), nullable=False),
        sa.Column(
            "geometry",
            Geometry("MultiPolygon", srid=4326),
            nullable=False,
        ),
        sa.Column("source_name", sa.String(length=160), nullable=False),
        sa.Column("source_url", sa.String(length=500), nullable=True),
        sa.Column("license", sa.String(length=120), nullable=False),
        sa.Column("observed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("validation_status", sa.String(length=32), nullable=False, server_default="validated"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_municipalities_geometry",
        "municipalities",
        ["geometry"],
        postgresql_using="gist",
    )
    op.create_index("ix_municipalities_name_state", "municipalities", ["name", "state"])
    op.create_index("ix_municipalities_code", "municipalities", ["code"])

    op.create_table(
        "fiscal_modules",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            onupdate=sa.func.now(),
            nullable=False,
        ),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column("updated_by", sa.Uuid(), nullable=True),
        sa.Column("municipality", sa.String(length=120), nullable=False),
        sa.Column("state", sa.String(length=2), nullable=False),
        sa.Column("module_ha", sa.Numeric(precision=10, scale=4), nullable=False),
        sa.Column("source_name", sa.String(length=160), nullable=False),
        sa.Column("source_url", sa.String(length=500), nullable=True),
        sa.Column("license", sa.String(length=120), nullable=False),
        sa.Column("observed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("validation_status", sa.String(length=32), nullable=False, server_default="validated"),
        sa.Column("simulated", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_fiscal_modules_municipality_state",
        "fiscal_modules",
        ["municipality", "state"],
    )

    op.add_column(
        "indicators",
        sa.Column(
            "municipality_id",
            sa.Uuid(),
            sa.ForeignKey("municipalities.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.create_index("ix_indicators_municipality_id", "indicators", ["municipality_id"])


def downgrade() -> None:
    op.drop_index("ix_indicators_municipality_id", table_name="indicators")
    op.drop_column("indicators", "municipality_id")
    op.drop_index("ix_fiscal_modules_municipality_state", table_name="fiscal_modules")
    op.drop_table("fiscal_modules")
    op.drop_index("ix_municipalities_code", table_name="municipalities")
    op.drop_index("ix_municipalities_name_state", table_name="municipalities")
    op.drop_index("ix_municipalities_geometry", table_name="municipalities")
    op.drop_table("municipalities")
