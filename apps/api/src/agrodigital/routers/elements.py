from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, cast
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from geoalchemy2 import WKBElement
from geoalchemy2.shape import from_shape, to_shape
from shapely.geometry import LineString, mapping
from shapely.ops import split as shapely_split
from sqlalchemy import select
from sqlalchemy.orm import Session

from agrodigital.db import get_db
from agrodigital.models import TerritoryElement, User
from agrodigital.routers.auth import get_current_user
from agrodigital.routers.properties import get_owned_property
from agrodigital.schemas import (
    ElementValidationCreate,
    PaddockSplitCreate,
    TerritoryElementCreate,
    TerritoryElementList,
    TerritoryElementRead,
    TerritoryElementUpdate,
)
from agrodigital.services.geometry import as_geometry, clip_to_property
from agrodigital.services.validation import (
    ValidationTransitionError,
    validate_transition,
)

router = APIRouter(prefix="/properties/{property_id}/elements", tags=["elements"])


def _geojson(value: Any) -> dict[str, Any]:
    return dict(mapping(to_shape(value)))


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


def _validate_element_geometry(value: dict[str, Any]) -> Any:
    try:
        geometry = as_geometry(value)
        if geometry.is_empty or not geometry.is_valid:
            raise ValueError("Geometry must be valid and non-empty")
        min_x, min_y, max_x, max_y = geometry.bounds
        if not (-180 <= min_x <= max_x <= 180):
            raise ValueError("Longitude values must be within EPSG:4326 bounds")
        if not (-90 <= min_y <= max_y <= 90):
            raise ValueError("Latitude values must be within EPSG:4326 bounds")
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    return geometry


def _clip_to_property(geometry: Any, property_geom: Any) -> Any:
    try:
        return clip_to_property(geometry, property_geom)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc


def _get_owned_element(
    property_id: UUID,
    element_id: UUID,
    session: Session,
    current_user: User,
) -> tuple[Any, TerritoryElement]:
    property_ = get_owned_property(property_id, session, current_user)
    element = session.scalar(
        select(TerritoryElement).where(
            TerritoryElement.id == element_id,
            TerritoryElement.property_id == property_.id,
        )
    )
    if element is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Element not found",
        )
    return property_, element


@router.post(
    "",
    response_model=TerritoryElementRead,
    status_code=status.HTTP_201_CREATED,
)
def create_element(
    property_id: UUID,
    payload: TerritoryElementCreate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TerritoryElementRead:
    property_ = get_owned_property(property_id, session, current_user)
    geometry = _validate_element_geometry(payload.geometry)
    property_geom = to_shape(cast(WKBElement, property_.geometry))
    geometry = _clip_to_property(geometry, property_geom)
    element = TerritoryElement(
        property_id=property_.id,
        source_id=payload.source_id,
        category=payload.category,
        name=payload.name,
        geometry=from_shape(geometry, srid=4326),
        attributes=payload.attributes,
        confidence=(
            Decimal(str(payload.confidence))
            if payload.confidence is not None
            else None
        ),
        detection_method=payload.detection_method,
        observed_at=payload.observed_at,
        validation_status="confirmed",
    )
    session.add(element)
    session.commit()
    session.refresh(element)
    return _element_read(element)


@router.get("", response_model=TerritoryElementList)
def list_elements(
    property_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TerritoryElementList:
    property_ = get_owned_property(property_id, session, current_user)
    elements = session.scalars(
        select(TerritoryElement)
        .where(TerritoryElement.property_id == property_.id)
        .order_by(TerritoryElement.created_at.desc())
    ).all()
    return TerritoryElementList(root=[_element_read(item) for item in elements])


@router.get("/{element_id}", response_model=TerritoryElementRead)
def get_element(
    property_id: UUID,
    element_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TerritoryElementRead:
    _, element = _get_owned_element(property_id, element_id, session, current_user)
    return _element_read(element)


@router.patch("/{element_id}", response_model=TerritoryElementRead)
def update_element(
    property_id: UUID,
    element_id: UUID,
    payload: TerritoryElementUpdate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TerritoryElementRead:
    property_, element = _get_owned_element(
        property_id, element_id, session, current_user
    )
    updates = payload.model_dump(exclude_unset=True)
    geometry_payload = updates.pop("geometry", None)
    if geometry_payload is not None:
        geometry = _validate_element_geometry(geometry_payload)
        property_geom = to_shape(cast(WKBElement, property_.geometry))
        geometry = _clip_to_property(geometry, property_geom)
        element.geometry = from_shape(geometry, srid=4326)
    for field, value in updates.items():
        if field == "confidence" and value is not None:
            value = Decimal(str(value))
        setattr(element, field, value)
    session.commit()
    session.refresh(element)
    return _element_read(element)


@router.post("/{element_id}/validation", response_model=TerritoryElementRead)
def validate_element(
    property_id: UUID,
    element_id: UUID,
    payload: ElementValidationCreate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TerritoryElementRead:
    property_, element = _get_owned_element(
        property_id, element_id, session, current_user
    )
    updates: dict[str, Any] = {}
    changed_fields: set[str] = set()
    if payload.geometry is not None:
        geometry = _validate_element_geometry(payload.geometry)
        property_geom = to_shape(cast(WKBElement, property_.geometry))
        updates["geometry"] = _clip_to_property(geometry, property_geom)
        changed_fields.add("geometry")
    for field in ("name", "category"):
        value = getattr(payload, field)
        if value is not None and value != getattr(element, field):
            updates[field] = value
            changed_fields.add(field)
    if payload.attributes is not None and payload.attributes != element.attributes:
        updates["attributes"] = payload.attributes
    try:
        validate_transition(element.validation_status, payload.status, changed_fields)
    except ValidationTransitionError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    for field, value in updates.items():
        if field == "geometry":
            element.geometry = from_shape(value, srid=4326)
        else:
            setattr(element, field, value)
    element.validation_status = payload.status
    element.validated_by = current_user.id
    element.validated_at = datetime.now(timezone.utc)
    element.updated_by = current_user.id
    session.commit()
    session.refresh(element)
    return _element_read(element)


@router.get("/paddock-areas")
def derive_paddock_areas(
    property_id: UUID,
    fence_ids: str | None = None,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    property_ = get_owned_property(property_id, session, current_user)
    base = to_shape(cast(WKBElement, property_.geometry))
    stmt = select(TerritoryElement).where(
        TerritoryElement.property_id == property_.id,
        TerritoryElement.category == "pasture-fence",
    )
    if fence_ids:
        wanted = {part.strip() for part in fence_ids.split(",") if part.strip()}
        if wanted:
            fences = [f for f in session.scalars(stmt).all() if str(f.id) in wanted]
        else:
            fences = []
    else:
        fences = list(session.scalars(stmt).all())
    lines: list[Any] = [base.boundary]
    for fence in fences:
        geom = to_shape(cast(WKBElement, fence.geometry))
        parts = []
        if geom.geom_type == "LineString":
            parts = [geom]
        elif geom.geom_type == "MultiLineString":
            parts = list(geom.geoms)
        elif geom.geom_type == "Polygon":
            parts = [geom.exterior]
        elif geom.geom_type == "MultiPolygon":
            parts = [p.exterior for p in geom.geoms]
        for part in parts:
            coords = list(part.coords)
            if len(coords) < 2:
                continue
            minx, miny, maxx, maxy = base.bounds
            diag = ((maxx - minx) ** 2 + (maxy - miny) ** 2) ** 0.5 or 1.0
            ext = max(diag * 2.0, 0.01)

            def _ext(a, b, ext=ext):
                dx, dy = b[0] - a[0], b[1] - a[1]
                ln = ((dx * dx) + (dy * dy)) ** 0.5 or 1.0
                return (a[0] - dx / ln * ext, a[1] - dy / ln * ext)

            coords[0] = _ext(coords[0], coords[1])
            coords[-1] = _ext(coords[-1], coords[-2])
            lines.append(LineString(coords))

    from shapely.ops import polygonize, unary_union
    merged = unary_union(lines)
    pieces = []
    for poly in polygonize(merged):
        clipped = poly.intersection(base)
        if clipped.is_empty:
            continue
        if clipped.geom_type == "Polygon":
            pieces.append(clipped)
        elif clipped.geom_type == "MultiPolygon":
            pieces.extend(
                [
                    g
                    for g in clipped.geoms
                    if not g.is_empty and g.geom_type == "Polygon"
                ]
            )
    pieces = [p.buffer(0) for p in pieces if not p.is_empty]
    pieces = [p for p in pieces if p.area > 0.000000001]
    features = []
    for index, piece in enumerate(pieces, start=1):
        features.append({
            "id": f"area-{index}",
            "name": f"Piquete {index}",
            "geometry": mapping(piece),
        })
    return {
        "type": "FeatureCollection",
        "features": features,
        "fence_count": len(fences),
    }


@router.post(
    "/split-paddock",
    response_model=TerritoryElementList,
    status_code=status.HTTP_201_CREATED,
)
def split_paddock(
    property_id: UUID,
    payload: PaddockSplitCreate,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TerritoryElementList:
    property_ = get_owned_property(property_id, session, current_user)
    line = _validate_element_geometry(payload.split_line)
    if line.geom_type not in {"LineString", "MultiLineString"}:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="split_line must be a LineString",
        )

    if payload.source_element_id is not None:
        source = session.scalar(
            select(TerritoryElement).where(
                TerritoryElement.id == payload.source_element_id,
                TerritoryElement.property_id == property_.id,
            )
        )
        if source is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Element not found",
            )
        base_geom = to_shape(cast(WKBElement, source.geometry))
    else:
        source = None
        base_geom = to_shape(cast(WKBElement, property_.geometry))

    property_geom = to_shape(cast(WKBElement, property_.geometry))
    if not property_geom.covers(line):
        line = _clip_to_property(line, property_geom)
    if line.geom_type == "MultiLineString":
        from shapely.ops import linemerge

        merged = linemerge(line)
        if merged.geom_type == "LineString":
            line = merged
        else:
            line = max(line.geoms, key=lambda g: g.length)

    if base_geom.geom_type not in {"Polygon", "MultiPolygon"}:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Source geometry must be a polygon",
        )

    coords = list(line.coords)
    if len(coords) >= 2:
        minx, miny, maxx, maxy = base_geom.bounds
        diag = ((maxx - minx) ** 2 + (maxy - miny) ** 2) ** 0.5 or 1.0

        def _extend(
            a: tuple[float, float], b: tuple[float, float]
        ) -> tuple[float, float]:
            ax, ay = a
            bx, by = b
            dx, dy = bx - ax, by - ay
            length = ((dx ** 2) + (dy ** 2)) ** 0.5 or 1.0
            scale = (diag * 2) / length
            return (ax - dx * scale, ay - dy * scale)

        start = _extend(coords[1], coords[0])
        end_pt = _extend(coords[-2], coords[-1])
        from shapely.geometry import LineString as _LineString

        line = _LineString([start, *coords[1:-1], end_pt])

    if not base_geom.intersects(line):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Linha de corte deve cruzar a área selecionada",
        )

    polygons = list(shapely_split(base_geom, line).geoms)
    allowed_types = {"Polygon", "MultiPolygon"}
    polygons = [p for p in polygons if p.geom_type in allowed_types and not p.is_empty]

    if len(polygons) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A linha precisa dividir a área em pelo menos dois piquetes",
        )

    names = [name.strip() for name in payload.names if name and name.strip()]
    is_valid_category = payload.category in {"paddock", "pasture-fence"}
    category = payload.category if is_valid_category else "paddock"
    default_prefix = "Piquete" if category == "paddock" else "Área cercada"
    created: list[TerritoryElement] = []
    for index, piece in enumerate(polygons):
        name = names[index] if index < len(names) else f"{default_prefix} {index + 1}"
        element = TerritoryElement(
            property_id=property_.id,
            category=category,
            name=name,
            geometry=from_shape(piece, srid=4326),
            attributes={
                "generated_by": "split_paddock",
                "source_element_id": str(source.id) if source else None,
            },
            detection_method="manual_split",
            validation_status="confirmed",
        )
        session.add(element)
        created.append(element)

    if source is not None and source.category in {"pasture-fence", "paddock"}:
        session.delete(source)

    session.commit()
    for element in created:
        session.refresh(element)
    return TerritoryElementList(root=[_element_read(item) for item in created])

@router.delete("/{element_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_element(
    property_id: UUID,
    element_id: UUID,
    session: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    _, element = _get_owned_element(property_id, element_id, session, current_user)
    session.delete(element)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
