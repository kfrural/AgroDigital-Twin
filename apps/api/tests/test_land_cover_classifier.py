import numpy as np
import pytest

from agrodigital.config import Settings
from agrodigital.services.land_cover import LandCoverClassifier


def test_land_cover_classifier_predict_inline():
    settings = Settings()
    clf = LandCoverClassifier(settings)
    # Dados sintéticos 40x40 pixels com padrões claros para cada classe
    h, w = 40, 40
    sentinel_data = {
        "B02": np.full((h, w), 0.05, dtype=np.float32),
        "B03": np.full((h, w), 0.08, dtype=np.float32),
        "B04": np.full((h, w), 0.05, dtype=np.float32),
        "B08": np.full((h, w), 0.45, dtype=np.float32),  # Alto NIR -> vegetação densa
        "B11": np.full((h, w), 0.15, dtype=np.float32),
        "B12": np.full((h, w), 0.10, dtype=np.float32),
    }
    geometry = {
        "type": "Polygon",
        "coordinates": [[[-44, -20], [-43.9, -20], [-43.9, -19.9], [-44, -19.9], [-44, -20]]],
    }
    result = clf.predict_from_sentinel(sentinel_data=sentinel_data, geometry=geometry)
    assert "classes" in result
    assert isinstance(result["classes"], list)
    # Deve detectar pelo menos vegetação densa
    assert len(result["classes"]) > 0
    for c in result["classes"]:
        assert c["code"] in {"dense_vegetation", "grassland", "cropland", "bare_soil", "water", "built_up"}
        assert 0 <= c["confidence"] <= 1


def test_land_cover_classifier_model_saved():
    """Verifica que modelo é salvo após primeira predição."""
    from pathlib import Path
    settings = Settings()
    # Remove modelo anterior se existir
    model_path = Path(settings.model_dir) / "land_cover_rf.joblib"
    if model_path.exists():
        model_path.unlink()
    
    clf = LandCoverClassifier(settings)
    h, w = 10, 10
    sentinel_data = {
        "B02": np.full((h, w), 0.05, dtype=np.float32),
        "B03": np.full((h, w), 0.08, dtype=np.float32),
        "B04": np.full((h, w), 0.05, dtype=np.float32),
        "B08": np.full((h, w), 0.4, dtype=np.float32),
        "B11": np.full((h, w), 0.2, dtype=np.float32),
        "B12": np.full((h, w), 0.15, dtype=np.float32),
    }
    geometry = {
        "type": "Polygon",
        "coordinates": [[[-44, -20], [-43.9, -20], [-43.9, -19.9], [-44, -19.9], [-44, -20]]],
    }
    clf.predict_from_sentinel(sentinel_data=sentinel_data, geometry=geometry)
    assert model_path.exists()


def test_land_cover_classes_structure():
    """Verifica estrutura das 6 classes simplificadas."""
    settings = Settings()
    clf = LandCoverClassifier(settings)
    # As classes simplificadas devem estar disponíveis
    expected_codes = {"dense_vegetation", "grassland", "cropland", "bare_soil", "water", "built_up"}
    assert hasattr(clf, 'SIMPLIFIED_CLASSES')
    actual_codes = set(clf.SIMPLIFIED_CLASSES.keys())
    assert actual_codes == expected_codes
    for _code, info in clf.SIMPLIFIED_CLASSES.items():
        # SIMPLIFIED_CLASSES é dict[str, tuple[name, color, description]]
        assert isinstance(info, tuple)
        assert len(info) == 3
        name, color, description = info
        assert isinstance(name, str) and len(name) > 0
        assert isinstance(color, str) and color.startswith("#")
        assert isinstance(description, str) and len(description) > 0


def test_land_cover_predict_returns_polygons():
    """Verifica que predição retorna polígonos com área."""
    settings = Settings()
    clf = LandCoverClassifier(settings)
    h, w = 30, 30
    # Cria padrões distintos para cada classe
    sentinel_data = {
        "B02": np.random.rand(h, w).astype(np.float32) * 0.1,
        "B03": np.random.rand(h, w).astype(np.float32) * 0.15,
        "B04": np.random.rand(h, w).astype(np.float32) * 0.1,
        "B08": np.random.rand(h, w).astype(np.float32) * 0.4,
        "B11": np.random.rand(h, w).astype(np.float32) * 0.2,
        "B12": np.random.rand(h, w).astype(np.float32) * 0.15,
    }
    geometry = {
        "type": "Polygon",
        "coordinates": [[[-44, -20], [-43.9, -20], [-43.9, -19.9], [-44, -19.9], [-44, -20]]],
    }
    result = clf.predict_from_sentinel(sentinel_data=sentinel_data, geometry=geometry)
    
    for c in result["classes"]:
        assert "polygon" in c
        assert "area_ha" in c
        assert c["area_ha"] >= 0
        # Polygon deve ser GeoJSON-like
        assert c["polygon"]["type"] in ("Polygon", "MultiPolygon")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])