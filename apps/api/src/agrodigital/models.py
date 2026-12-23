from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal

from geoalchemy2 import Geometry
from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Numeric,
    String,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from agrodigital.db import Base


class AuditMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    updated_by: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))


class User(AuditMixin, Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        index=True,
        nullable=False,
    )
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    preferences: Mapped[dict[str, object]] = mapped_column(
        JSON,
        default=dict,
        nullable=False,
    )

    properties: Mapped[list[Property]] = relationship(back_populates="owner")


class DataSource(AuditMixin, Base):
    __tablename__ = "data_sources"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    name: Mapped[str] = mapped_column(
        String(160),
        unique=True,
        index=True,
        nullable=False,
    )
    source_type: Mapped[str] = mapped_column(String(64), nullable=False)
    license: Mapped[str] = mapped_column(String(120), nullable=False)
    acquired_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    version: Mapped[str | None] = mapped_column(String(64))
    metadata_: Mapped[dict[str, object]] = mapped_column(
        "metadata",
        JSON,
        default=dict,
        nullable=False,
    )
    validation_status: Mapped[str] = mapped_column(
        String(32),
        default="pending",
        nullable=False,
    )

    elements: Mapped[list[TerritoryElement]] = relationship(back_populates="source")
    indicators: Mapped[list[Indicator]] = relationship(back_populates="source")


class Property(AuditMixin, Base):
    __tablename__ = "properties"
    __table_args__ = (
        Index("ix_properties_geometry", "geometry", postgresql_using="gist"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    owner_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    geometry: Mapped[object] = mapped_column(
        Geometry("Geometry", srid=4326),
        nullable=False,
    )
    area_ha: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False)
    perimeter_m: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    municipality: Mapped[str | None] = mapped_column(String(120))
    state: Mapped[str | None] = mapped_column(String(2))
    fiscal_module_ha: Mapped[Decimal | None] = mapped_column(Numeric(10, 4))
    size_class: Mapped[str | None] = mapped_column(String(20))
    activities: Mapped[list[str]] = mapped_column(
        JSON,
        default=list,
        nullable=False,
    )
    geometry_source: Mapped[str] = mapped_column(
        String(80),
        default="user_drawing",
        nullable=False,
    )
    validation_status: Mapped[str] = mapped_column(
        String(32),
        default="pending",
        nullable=False,
    )

    owner: Mapped[User] = relationship(back_populates="properties")
    elements: Mapped[list[TerritoryElement]] = relationship(
        back_populates="property", passive_deletes=True
    )
    indicators: Mapped[list[Indicator]] = relationship(
        back_populates="property", passive_deletes=True
    )
    alerts: Mapped[list[Alert]] = relationship(
        back_populates="property", passive_deletes=True
    )


class TerritoryElement(AuditMixin, Base):
    __tablename__ = "territory_elements"
    __table_args__ = (
        Index("ix_territory_elements_geometry", "geometry", postgresql_using="gist"),
        CheckConstraint(
            "validation_status IN "
            "('pending_confirmation','confirmed','corrected','rejected')",
            name="ck_territory_elements_validation_status",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    property_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("properties.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    source_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("data_sources.id", ondelete="SET NULL"),
        index=True,
    )
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    name: Mapped[str | None] = mapped_column(String(120))
    geometry: Mapped[object] = mapped_column(
        Geometry("Geometry", srid=4326),
        nullable=False,
    )
    attributes: Mapped[dict[str, object]] = mapped_column(
        JSON,
        default=dict,
        nullable=False,
    )
    confidence: Mapped[Decimal | None] = mapped_column(Numeric(5, 4))
    detection_method: Mapped[str | None] = mapped_column(String(80))
    observed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    validation_status: Mapped[str] = mapped_column(
        String(32),
        default="pending_confirmation",
        nullable=False,
    )
    validated_by: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    validated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    property: Mapped[Property] = relationship(back_populates="elements")
    source: Mapped[DataSource | None] = relationship(back_populates="elements")
    indicators: Mapped[list[Indicator]] = relationship(back_populates="element")
    alerts: Mapped[list[Alert]] = relationship(back_populates="element")


class Municipality(AuditMixin, Base):
    __tablename__ = "municipalities"
    __table_args__ = (
        Index("ix_municipalities_geometry", "geometry", postgresql_using="gist"),
        Index("ix_municipalities_name_state", "name", "state"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    code: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    state: Mapped[str] = mapped_column(String(2), nullable=False)
    geometry: Mapped[object] = mapped_column(
        Geometry("MultiPolygon", srid=4326), nullable=False
    )
    source_name: Mapped[str] = mapped_column(String(160), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    license: Mapped[str] = mapped_column(String(120), nullable=False)
    observed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    validation_status: Mapped[str] = mapped_column(
        String(32), default="validated", nullable=False
    )

    indicators: Mapped[list[Indicator]] = relationship(
        back_populates="municipality", passive_deletes=True
    )


class FiscalModule(AuditMixin, Base):
    __tablename__ = "fiscal_modules"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    municipality: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    state: Mapped[str] = mapped_column(String(2), nullable=False, index=True)
    module_ha: Mapped[Decimal] = mapped_column(Numeric(10, 4), nullable=False)
    source_name: Mapped[str] = mapped_column(String(160), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    license: Mapped[str] = mapped_column(String(120), nullable=False)
    observed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    validation_status: Mapped[str] = mapped_column(
        String(32), default="validated", nullable=False
    )
    simulated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    __table_args__ = (
        Index("ix_fiscal_modules_municipality_state", "municipality", "state"),
    )


class Indicator(AuditMixin, Base):
    __tablename__ = "indicators"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    property_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("properties.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    element_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("territory_elements.id", ondelete="CASCADE"),
        index=True,
    )
    source_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("data_sources.id", ondelete="SET NULL"),
        index=True,
    )
    municipality_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("municipalities.id", ondelete="SET NULL"),
        index=True,
    )
    code: Mapped[str] = mapped_column(String(64), nullable=False)
    value: Mapped[float] = mapped_column(Float, nullable=False)
    unit: Mapped[str] = mapped_column(String(16), nullable=False)
    period_start: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    period_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    method: Mapped[str | None] = mapped_column(String(120))
    computed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    validation_status: Mapped[str] = mapped_column(
        String(32),
        default="pending",
        nullable=False,
    )

    property: Mapped[Property] = relationship(back_populates="indicators")
    element: Mapped[TerritoryElement | None] = relationship(back_populates="indicators")
    source: Mapped[DataSource | None] = relationship(back_populates="indicators")
    municipality: Mapped[Municipality | None] = relationship(
        back_populates="indicators"
    )


class Alert(AuditMixin, Base):
    __tablename__ = "alerts"
    __table_args__ = (
        CheckConstraint(
            "severity IN ('info', 'warning', 'critical')",
            name="ck_alerts_severity",
        ),
        CheckConstraint(
            "status IN ('open', 'acknowledged', 'resolved')",
            name="ck_alerts_status",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    property_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("properties.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    element_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("territory_elements.id", ondelete="SET NULL"),
        index=True,
    )
    kind: Mapped[str] = mapped_column(String(64), nullable=False)
    severity: Mapped[str] = mapped_column(String(16), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str] = mapped_column(String(2000), nullable=False)
    evidence: Mapped[dict[str, object]] = mapped_column(
        JSON,
        default=dict,
        nullable=False,
    )
    confidence: Mapped[Decimal | None] = mapped_column(Numeric(5, 4))
    observed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(20), default="open", nullable=False)
    recommended_action: Mapped[str | None] = mapped_column(String(2000))
    validation_status: Mapped[str] = mapped_column(
        String(32),
        default="pending",
        nullable=False,
    )

    property: Mapped[Property] = relationship(back_populates="alerts")
    element: Mapped[TerritoryElement | None] = relationship(back_populates="alerts")


class TerrainSnapshot(AuditMixin, Base):
    __tablename__ = "terrain_snapshots"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    property_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("properties.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    payload: Mapped[dict[str, object]] = mapped_column(
        JSONB,
        default=dict,
        nullable=False,
    )
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        index=True,
        nullable=False,
    )


class Prospect(AuditMixin, Base):
    __tablename__ = "prospects"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(
        String(255), nullable=False, unique=True, index=True
    )
    phone: Mapped[str] = mapped_column(String(32), nullable=False)
    source: Mapped[str] = mapped_column(String(64), default="landing", nullable=False)
    consent_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )


__all__ = [
    "Alert",
    "FiscalModule",
    "Municipality",
    "Prospect",
    "DataSource",
    "Indicator",
    "Property",
    "TerrainSnapshot",
    "TerritoryElement",
    "User",
]
