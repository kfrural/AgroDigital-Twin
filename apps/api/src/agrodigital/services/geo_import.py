"""Serviço de importação de geometrias via GeoJSON e KML."""

from __future__ import annotations

from decimal import Decimal
from typing import Any
from uuid import UUID

from geoalchemy2.shape import from_shape
from shapely.geometry import MultiPolygon, Polygon, shape

from agrodigital.models import Property
from agrodigital.services.classification import classify_fiscal_module
from agrodigital.services.geometry import area_hectares, perimeter_meters, validate_polygon
from agrodigital.services.territory import (
    identify_municipality_by_geometry_db,
    resolve_fiscal_module_db,
)


class GeoImportError(ValueError):
    """Erro na importação de geometria."""


def parse_geojson(geojson: dict[str, Any]) -> list[Polygon]:
    """Extrai polígonos válidos de um GeoJSON FeatureCollection, Feature ou Geometry."""
    if not isinstance(geojson, dict):
        raise GeoImportError("GeoJSON deve ser um objeto")

    geom_type = geojson.get("type")
    if geom_type is None:
        raise GeoImportError("GeoJSON deve ter campo 'type'")

    polygons: list[Polygon] = []

    if geom_type == "FeatureCollection":
        features = geojson.get("features")
        if not isinstance(features, list):
            raise GeoImportError("FeatureCollection deve ter 'features' como lista")
        for feat in features:
            polygons.extend(_parse_feature(feat))
    elif geom_type == "Feature":
        polygons.extend(_parse_feature(geojson))
    elif geom_type in ("Polygon", "MultiPolygon"):
        polygons.extend(_parse_geometry(geojson))
    else:
        raise GeoImportError(f"Tipo GeoJSON não suportado para importação: {geom_type}")

    if not polygons:
        raise GeoImportError("Nenhum polígono válido encontrado no GeoJSON")

    return polygons


def _parse_feature(feature: dict[str, Any]) -> list[Polygon]:
    if not isinstance(feature, dict) or feature.get("type") != "Feature":
        return []
    geom = feature.get("geometry")
    if not geom:
        return []
    return _parse_geometry(geom)


def _parse_geometry(geom: dict[str, Any]) -> list[Polygon]:
    geom_type = geom.get("type")
    coords = geom.get("coordinates") if isinstance(geom, dict) else None
    if not coords:
        return []
    try:
        parsed = shape({"type": geom_type, "coordinates": coords})
    except Exception as e:
        raise GeoImportError(f"Coordenadas GeoJSON inválidas: {e}") from e
    if geom_type == "Polygon" and isinstance(parsed, Polygon) and parsed.is_valid:
        return [parsed]
    if geom_type == "MultiPolygon" and isinstance(parsed, MultiPolygon):
        return [p for p in parsed.geoms if p.is_valid]
    return []


def parse_kml(kml_content: str) -> list[Polygon]:
    """Extrai polígonos de um KML usando lxml."""
    try:
        from lxml import etree
    except ImportError as e:
        raise GeoImportError("lxml não está instalado; não é possível parsear KML") from e

    polygons: list[Polygon] = []
    ns = {"kml": "http://www.opengis.net/kml/2.2"}

    try:
        parser = etree.XMLParser(remove_blank_text=True)
        root = etree.fromstring(kml_content.encode("utf-8"), parser)
    except Exception as e:
        raise GeoImportError(f"Falha ao parsear KML: {e}") from e

    for placemark in root.xpath("//kml:Placemark", namespaces=ns):
        for polygon_elem in placemark.xpath(".//kml:Polygon", namespaces=ns):
            outer = polygon_elem.xpath(
                ".//kml:outerBoundaryIs/kml:LinearRing/kml:coordinates",
                namespaces=ns,
            )
            if not outer or not outer[0].text:
                continue
            poly = _parse_kml_coordinates(outer[0].text.strip())
            if poly:
                polygons.append(poly)

    if not polygons:
        raise GeoImportError("Nenhum polígono válido encontrado no KML")

    return polygons


def _parse_kml_coordinates(coord_text: str) -> Polygon | None:
    coords: list[tuple[float, float]] = []
    try:
        for pair in coord_text.split():
            parts = pair.split(",")
            if len(parts) >= 2:
                coords.append((float(parts[0]), float(parts[1])))
    except ValueError as e:
        raise GeoImportError(f"Coordenadas KML inválidas: {e}") from e
    if len(coords) < 4:
        return None
    if coords[0] != coords[-1]:
        coords.append(coords[0])
    poly = Polygon(coords)
    return poly if poly.is_valid else None


def validate_imported_geometry(polygon: Polygon) -> Polygon:
    """Valida polígono importado: SRID 4326, sem auto-intersecção e dentro do Brasil."""
    if not polygon.is_valid:
        raise GeoImportError("Geometria inválida (auto-intersecção ou malformada)")
    if polygon.is_empty or polygon.area <= 0:
        raise GeoImportError("Geometria vazia ou com área zero")

    minx, miny, maxx, maxy = polygon.bounds
    if not (-75 <= minx <= -34 and -75 <= maxx <= -34 and -35 <= miny <= 7 and -35 <= maxy <= 7):
        raise GeoImportError("Geometria fora dos limites aproximados do Brasil")

    return polygon


def create_properties_from_polygons(
    session,
    polygons: list[Polygon],
    owner_id: UUID,
    name: str | None,
    geometry_source: str,
) -> list[Property]:
    """Cria propriedades a partir de lista de polígonos validados."""
    properties: list[Property] = []

    for i, poly in enumerate(polygons):
        validated = validate_polygon(validate_imported_geometry(poly))
        area = area_hectares(validated)
        perimeter = perimeter_meters(validated)

        municipality_info = identify_municipality_by_geometry_db(session, validated.wkt)
        municipality = municipality_info.get("name") if municipality_info else None
        state = municipality_info.get("state") if municipality_info else None

        fiscal_module_ha = None
        if municipality:
            fm = resolve_fiscal_module_db(session, municipality, state)
            if fm:
                fiscal_module_ha = fm.get("module_ha")

        size_class = None
        if fiscal_module_ha is not None:
            size_class = classify_fiscal_module(area, fiscal_module_ha)

        prop_name = name if name else "Propriedade importada"
        if len(polygons) > 1:
            prop_name = f"{prop_name} {i + 1}"

        property_ = Property(
            owner_id=owner_id,
            created_by=owner_id,
            name=prop_name,
            geometry=from_shape(validated, srid=4326),
            area_ha=Decimal(str(area)),
            perimeter_m=Decimal(str(perimeter)),
            municipality=municipality,
            state=state,
            fiscal_module_ha=fiscal_module_ha,
            size_class=size_class,
            activities=[],
            geometry_source=geometry_source,
            validation_status="validated",
        )
        session.add(property_)
        properties.append(property_)

    session.flush()
    return properties
