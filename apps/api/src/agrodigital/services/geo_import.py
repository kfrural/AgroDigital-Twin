"""Serviço de importação de geometrias via GeoJSON e KML."""

from __future__ import annotations

from pathlib import Path
from typing import Any
from uuid import UUID

from shapely.geometry import MultiPolygon, Polygon, shape
from shapely.ops import unary_union

from agrodigital.config import Settings
from agrodigital.models import Property, TerritoryElement
from agrodigital.services.geometry import area_hectares, perimeter_meters, validate_polygon
from agrodigital.services.territory import (
    identify_municipality_by_geometry_db,
    resolve_fiscal_module_db,
)


class GeoImportError(ValueError):
    """Erro na importação de geometria."""
    pass


def parse_geojson(geojson: dict[str, Any]) -> list[Polygon]:
    """Extrai polígonos válidos de um GeoJSON.

    Suporta FeatureCollection, Feature, Geometry (Polygon/MultiPolygon).
    Retorna lista de shapely Polygons.
    """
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
    """Extrai geometria de um Feature GeoJSON."""
    if not isinstance(feature, dict) or feature.get("type") != "Feature":
        return []
    geom = feature.get("geometry")
    if not geom:
        return []
    return _parse_geometry(geom)


def _parse_geometry(geom: dict[str, Any]) -> list[Polygon]:
    """Converte geometria GeoJSON em shapely Polygons."""
    geom_type = geom.get("type")
    if geom_type == "Polygon":
        coords = geom.get("coordinates")
        if not coords:
            return []
        try:
            poly = shape({"type": "Polygon", "coordinates": coords})
            if isinstance(poly, Polygon) and poly.is_valid:
                return [poly]
        except Exception:
            pass
        return []
    elif geom_type == "MultiPolygon":
        coords = geom.get("coordinates")
        if not coords:
            return []
        try:
            multi = shape({"type": "MultiPolygon", "coordinates": coords})
            if isinstance(multi, MultiPolygon):
                return [p for p in multi.geoms if p.is_valid]
        except Exception:
            pass
        return []
    return []


def parse_kml(kml_content: str) -> list[Polygon]:
    """Extrai polígonos de um KML usando lxml."""
    try:
        from lxml import etree
    except ImportError:
        raise GeoImportError("lxml não está instalado; não é possível parsear KML")

    polygons: list[Polygon] = []

    try:
        # Remove namespace para facilitar XPath
        parser = etree.XMLParser(remove_blank_text=True)
        root = etree.fromstring(kml_content.encode("utf-8"), parser)

        # Namespace KML
        ns = {"kml": "http://www.opengis.net/kml/2.2"}

        # Busca todos os Placemarks com Polygon
        for placemark in root.xpath("//kml:Placemark", namespaces=ns):
            for polygon_elem in placemark.xpath(".//kml:Polygon", namespaces=ns):
                outer = polygon_elem.xpath(".//kml:outerBoundaryIs/kml:LinearRing/kml:coordinates", namespaces=ns)
                if not outer:
                    continue
                coords_text = outer[0].text
                if not coords_text:
                    continue
                poly = _parse_kml_coordinates(coords_text.strip())
                if poly:
                    polygons.append(poly)
    except Exception as e:
        raise GeoImportError(f"Falha ao parsear KML: {e}") from e

    if not polygons:
        raise GeoImportError("Nenhum polígono válido encontrado no KML")

    return polygons


def _parse_kml_coordinates(coord_text: str) -> Polygon | None:
    """Converte string de coordenadas KML em shapely Polygon.

    Formato KML: "lon,lat,alt lon,lat,alt ..."
    """
    try:
        coords = []
        for pair in coord_text.split():
            parts = pair.split(",")
            if len(parts) >= 2:
                lon = float(parts[0])
                lat = float(parts[1])
                coords.append((lon, lat))
        if len(coords) >= 4:
            # Fecha o anel se necessário
            if coords[0] != coords[-1]:
                coords.append(coords[0])
            return Polygon(coords)
    except Exception:
        pass
    return None


def validate_imported_geometry(polygon: Polygon) -> Polygon:
    """Valida polígono importado: SRID 4326, sem auto-intersecção, limites razoáveis."""
    if not polygon.is_valid:
        raise GeoImportError("Geometria inválida (auto-intersecção ou malformada)")

    if polygon.is_empty:
        raise GeoImportError("Geometria vazia")

    if polygon.area <= 0:
        raise GeoImportError("Área deve ser maior que zero")

    # Verifica limites aproximados do Brasil (com margem)
    bounds = polygon.bounds  # (minx, miny, maxx, maxy)
    minx, miny, maxx, maxy = bounds

    # Brasil: aprox. lon -74 a -35, lat -34 a 6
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
    from datetime import datetime, timezone
    from decimal import Decimal
    from shapely.geometry import mapping
    from geoalchemy2.shape import to_shape

    properties: list[Property] = []
    detected_at = datetime.now(timezone.utc)

    for i, poly in enumerate(polygons):
        # Valida cada polígono
        validated = validate_polygon(poly)

        area = area_hectares(validated)
        perimeter = perimeter_meters(validated)

        # Identifica município e módulo fiscal via banco de dados
        geom_wkt = validated.wkt  # shapely Polygon has .wkt property

        # Use database-based municipality identification
        municipality_info = identify_municipality_by_geometry_db(session, geom_wkt)
        municipality = municipality_info.get("name") if municipality_info else None
        state = municipality_info.get("state") if municipality_info else None

        fiscal_module_ha = None
        if municipality:
            fm = resolve_fiscal_module_db(session, municipality, state)
            if fm:
                fiscal_module_ha = fm.get("module_ha")

        from agrodigital.services.classification import classify_fiscal_module
        size_class = None
        if fiscal_module_ha is not None:
            size_class = classify_fiscal_module(area, fiscal_module_ha)

        prop_name = name if name else f"Propriedade importada {i + 1}"
        if len(polygons) > 1:
            prop_name = f"{prop_name} {i + 1}"

        from geoalchemy2.shape import from_shape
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