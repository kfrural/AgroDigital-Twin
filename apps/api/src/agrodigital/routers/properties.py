from __future__ import annotations

import json
from collections.abc import Mapping
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from geoalchemy2.functions import ST_AsText
from geoalchemy2.shape import from_shape, to_shape
from shapely.geometry import mapping
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.models import Property, TerritoryElement, User
from agrodigital.routers.auth import get_current_user
from agrodigital.schemas import (
    PropertyCreate,
    PropertyGeometryUpdate,
    PropertyImportRequest,
    PropertyList,
    PropertyRead,
    PropertyUpdate,
    TerritoryElementRead,
)
from agrodigital.services.classification import classify_fiscal_module
from agrodigital.services.data_sources import get_or_create_data_source
from agrodigital.services.demo_data import create_demo_property
from agrodigital.services.geo_import import (
    GeoImportError,
    create_properties_from_polygons,
    parse_geojson,
    parse_kml,
)
from agrodigital.services.geometry import (
    area_hectares,
    perimeter_meters,
    validate_polygon,
)
from agrodigital.services.report import generate_report, report_filename
from agrodigital.services.suggestions import PROCESSING_VERSION
from agrodigital.services.territory import (
    identify_municipality,
    identify_municipality_by_geometry_db,
    resolve_fiscal_module,
    resolve_fiscal_module_db,
)

router = APIRouter(prefix="/properties", tags=["properties"])

INFERENCE_CATEGORIES = (
    "municipality_inference",
    "state_inference",
    "fiscal_module_inference",
)


def reference_municipalities() -> Mapping[str, Any]:
    path = Path(__file__).parents[1] / "data/real/municipalities_mg.geojson"
    return json.loads(path.read_text(encoding="utf-8"))


def reference_fiscal_modules() -> list[Mapping[str, Any]]:
    path = Path(__file__).parents[1] / "data/real/fiscal_modules.json"
    return json.loads(path.read_text(encoding="utf-8"))


def _geojson(value: Any) -> dict[str, Any]:
    return dict(mapping(to_shape(value)))


def _inference_spec(
    category: str,
    name: str,
    source: str,
    observed_at: str | None,
    detection_method: str,
    detected_at: datetime,
    confidence: float | None = None,
    **extra: Any,
) -> dict[str, Any]:
    return {
        "category": category,
        "name": name,
        "attributes": {
            "source": source,
            "observed_at": observed_at,
            "simulated": source == "simulado",
            "inferred_at": detected_at.isoformat(),
            "license": str(extra.get("license") or "simulado"),
            "source_url": str(extra.get("source_url") or "simulado"),
            "processing_version": PROCESSING_VERSION,
            **extra,
        },
        "confidence": Decimal(str(confidence)) if confidence is not None else None,
        "detection_method": detection_method,
        "observed_at": detected_at,
        "validation_status": "pending_confirmation",
    }


def _identify_municipality_with_fallback(
    session: Session,
    geometry: Mapping[str, Any],
) -> dict[str, Any] | None:
    """Tenta identificar o município pelo banco (PostGIS); cai de volta ao JSON."""
    try:
        from shapely.geometry import mapping as shp_mapping

        wkt = ST_AsText(func.ST_GeomFromText(shp_mapping(geometry), 4326))
    except Exception:
        wkt = None
    if wkt is not None:
        try:
            result = identify_municipality_by_geometry_db(session, str(wkt))
            if result is not None:
                return result
        except Exception:
            pass
    return identify_municipality(geometry, reference_municipalities())


def _resolve_fiscal_module_with_fallback(
    session: Session,
    municipality: str,
    state: str | None = None,
) -> dict[str, Any] | None:
    """Tenta consultar o módulo fiscal pelo banco; cai de volta ao JSON."""
    try:
        result = resolve_fiscal_module_db(session, municipality, state)
        if result is not None:
            return result
    except Exception:
        pass
    return resolve_fiscal_module(municipality, reference_fiscal_modules(), state)


def _element_read(value: TerritoryElement) -> TerritoryElementRead:
    return TerritoryElementRead(
        id=value.id,
        property_id=value.property_id,
        source_id=value.source_id,
        category=value.category,
        name=value.name,
        geometry=_geojson(value.geometry),
        attributes=value.attributes,
        confidence=value.confidence,
        detection_method=value.detection_method,
        observed_at=value.observed_at,
        validation_status=value.validation_status,
        created_at=value.created_at,
        validated_by=value.validated_by,
        validated_at=value.validated_at,
    )


def _inferences(value: Property) -> list[TerritoryElementRead]:
    return sorted(
        (
            _element_read(item)
            for item in value.elements
            if item.category in INFERENCE_CATEGORIES
            or item.validation_status == "pending_confirmation"
        ),
        key=lambda item: (item.category, str(item.id)),
    )


def _property_read(value: Property) -> PropertyRead:
    return PropertyRead(
        id=value.id,
        owner_id=value.owner_id,
        name=value.name,
        geometry=_geojson(value.geometry),
        area_ha=value.area_ha,
        perimeter_m=value.perimeter_m,
        municipality=value.municipality,
        state=value.state,
        fiscal_module_ha=value.fiscal_module_ha,
        size_class=value.size_class,
        activities=value.activities,
        geometry_source=value.geometry_source,
        validation_status=value.validation_status,
        created_at=value.created_at,
        element_count=len(value.elements),
        inferences=_inferences(value),
    )


def get_owned_property(
    property_id: UUID,
    session: Session,
    current_user: User,
) -> Property:
    property_ = session.scalar(
        select(Property).where(
            Property.id == property_id,
            Property.owner_id == current_user.id,
        )
    )
    if property_ is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Property not found",
        )
    return property_


@router.post("", response_model=PropertyRead, status_code=status.HTTP_201_CREATED)
def create_property(
    payload: PropertyCreate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyRead:
    try:
        polygon = validate_polygon(payload.geometry)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    area = area_hectares(polygon)
    perimeter = perimeter_meters(polygon)
    detected_at = datetime.now(timezone.utc)
    inference_specs: list[dict[str, Any]] = []
    municipality = payload.municipality
    state = payload.state
    if municipality is None or state is None:
        territory = _identify_municipality_with_fallback(session, mapping(polygon))
        if territory is not None:
            if municipality is None:
                municipality = territory["name"]
                inference_specs.append(
                    _inference_spec(
                        "municipality_inference",
                        municipality,
                        territory["source"],
                        territory["observed_at"],
                        territory["method"],
                        detected_at,
                        territory.get("confidence"),
                        value=municipality,
                        license=territory.get("license"),
                        source_url=territory.get("source_url"),
                    )
                )
            if state is None:
                state = territory["state"]
                inference_specs.append(
                    _inference_spec(
                        "state_inference",
                        state,
                        territory["source"],
                        territory["observed_at"],
                        territory["method"],
                        detected_at,
                        territory.get("confidence"),
                        value=state,
                        license=territory.get("license"),
                        source_url=territory.get("source_url"),
                    )
                )
    fiscal_module_ha = payload.fiscal_module_ha
    if fiscal_module_ha is None and municipality is not None:
        record = _resolve_fiscal_module_with_fallback(session, municipality, state)
        if record is not None:
            fiscal_module_ha = Decimal(str(record["module_ha"]))
            inference_specs.append(
                _inference_spec(
                    "fiscal_module_inference",
                    str(fiscal_module_ha),
                    str(record["source"]),
                    str(record["observed_at"]) if record.get("observed_at") else None,
                    "fiscal_module_lookup",
                    detected_at,
                    value=str(fiscal_module_ha),
                    license=record.get("license"),
                    source_url=record.get("source_url"),
                )
            )
    size_class = None
    if fiscal_module_ha is not None:
        size_class = classify_fiscal_module(area, fiscal_module_ha)
    property_ = Property(
        owner_id=current_user.id,
        created_by=current_user.id,
        name=payload.name,
        geometry=from_shape(polygon, srid=4326),
        area_ha=Decimal(str(area)),
        perimeter_m=Decimal(str(perimeter)),
        municipality=municipality,
        state=state,
        fiscal_module_ha=fiscal_module_ha,
        size_class=size_class,
        activities=payload.activities,
        geometry_source=payload.geometry_source,
        validation_status="validated",
    )
    session.add(property_)
    session.flush()
    sources: dict[str, Any] = {}
    for spec in inference_specs:
        source_name = str(spec["attributes"]["source"])
        if source_name in sources:
            continue
        sources[source_name] = get_or_create_data_source(
            session,
            name=source_name,
            source_type="territorial_reference",
            license_=str(spec["attributes"].get("license") or "simulado"),
            acquired_at=detected_at,
            version=PROCESSING_VERSION,
            metadata_={
                "url": str(spec["attributes"].get("source_url") or "simulado"),
                "processing_version": PROCESSING_VERSION,
            },
        )
    for spec in inference_specs:
        source_name = str(spec["attributes"]["source"])
        session.add(
            TerritoryElement(
                property_id=property_.id,
                geometry=from_shape(polygon, srid=4326),
                source_id=sources[source_name].id,
                **spec,
            )
        )
    session.commit()
    session.refresh(property_)
    return _property_read(property_)


@router.get("", response_model=PropertyList)
def list_properties(
    name: str | None = Query(default=None, max_length=160),
    municipality: str | None = Query(default=None, max_length=120),
    state: str | None = Query(default=None, pattern=r"^[A-Z]{2}$"),
    size_class: str | None = Query(default=None, max_length=20),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyList:
    statement = select(Property).where(Property.owner_id == current_user.id)
    if name is not None:
        statement = statement.where(Property.name.ilike(f"%{name}%"))
    if municipality is not None:
        statement = statement.where(Property.municipality.ilike(f"%{municipality}%"))
    if state is not None:
        statement = statement.where(Property.state == state)
    if size_class is not None:
        statement = statement.where(Property.size_class == size_class)
    properties = session.scalars(
        statement.order_by(Property.created_at.desc()).limit(limit).offset(offset)
    ).all()
    return PropertyList(root=[_property_read(item) for item in properties])


@router.post("/demo", response_model=PropertyRead, status_code=status.HTTP_201_CREATED)
def create_demo(
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyRead:
    property_ = create_demo_property(session, current_user.id)
    return _property_read(property_)


@router.get("/{property_id}", response_model=PropertyRead)
def read_property(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyRead:
    property_ = get_owned_property(property_id, session, current_user)
    return _property_read(property_)


@router.get("/{property_id}/report")
def get_property_report(
    property_id: UUID,
    format: Literal["geojson", "html", "pdf"] = Query(default="geojson"),
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    property_ = get_owned_property(property_id, session, current_user)
    if format == "pdf":
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail=(
                "Geração de PDF binário não está disponível nesta versão. "
                "Gere o relatório em HTML e use Imprimir > Salvar como PDF no navegador."
            ),
        )
    content, media_type = generate_report(session, property_, format)
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{report_filename(property_, format)}"'
        },
    )


@router.patch("/{property_id}", response_model=PropertyRead)
def update_property(
    property_id: UUID,
    payload: PropertyUpdate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyRead:
    property_ = get_owned_property(property_id, session, current_user)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(property_, field, value)
    property_.updated_by = current_user.id
    session.commit()
    session.refresh(property_)
    return _property_read(property_)


@router.put("/{property_id}/geometry", response_model=PropertyRead)
def update_property_geometry(
    property_id: UUID,
    payload: PropertyGeometryUpdate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyRead:
    property_ = get_owned_property(property_id, session, current_user)
    try:
        polygon = validate_polygon(payload.geometry)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
    area = area_hectares(polygon)
    property_.geometry = from_shape(polygon, srid=4326)
    property_.area_ha = Decimal(str(area))
    property_.perimeter_m = Decimal(str(perimeter_meters(polygon)))
    if property_.fiscal_module_ha is not None:
        property_.size_class = classify_fiscal_module(area, property_.fiscal_module_ha)
    else:
        property_.size_class = None
    property_.updated_by = current_user.id
    session.commit()
    session.refresh(property_)
    return _property_read(property_)


@router.post("/import", response_model=PropertyRead, status_code=status.HTTP_201_CREATED)
def import_property(
    payload: PropertyImportRequest,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PropertyRead:
    """Importa propriedade(s) via GeoJSON ou KML.

    Aceita exatamente um dos campos: geojson (FeatureCollection/Feature/Geometry)
    ou kml (string com conteúdo KML). Retorna a primeira propriedade criada.
    """
    try:
        if payload.geojson is not None:
            polygons = parse_geojson(payload.geojson)
            source = "geojson_import"
        elif payload.kml is not None:
            polygons = parse_kml(payload.kml)
            source = "kml_import"
        else:
            raise GeoImportError("Informe geojson ou kml")
    except GeoImportError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(e),
        ) from e

    try:
        properties = create_properties_from_polygons(
            session=session,
            polygons=polygons,
            owner_id=current_user.id,
            name=payload.name,
            geometry_source=source,
        )
    except ValueError as e:
        session.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(e),
        ) from e
    session.commit()
    for prop in properties:
        session.refresh(prop)
    return _property_read(properties[0])


@router.delete("/{property_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_property(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    property_ = get_owned_property(property_id, session, current_user)
    session.delete(property_)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
