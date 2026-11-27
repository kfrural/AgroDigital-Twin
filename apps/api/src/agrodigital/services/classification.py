from decimal import Decimal


def classify_fiscal_module(
    area_ha: float | Decimal,
    modulo_fiscal: float | Decimal,
) -> str:
    area = Decimal(str(area_ha))
    module = Decimal(str(modulo_fiscal))
    if area <= 0:
        raise ValueError("area_ha must be positive")
    if module <= 0:
        raise ValueError("modulo_fiscal must be positive")
    ratio = area / module
    if ratio <= Decimal("4"):
        return "pequena"
    if ratio <= Decimal("15"):
        return "media"
    return "grande"
