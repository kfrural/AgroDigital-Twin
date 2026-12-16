#!/usr/bin/env python3
"""
Download and process real IBGE municipal mesh for Minas Gerais.

Fonte oficial: IBGE - Malha Municipal (https://www.ibge.gov.br/geociencias/organizacao-do-territorio/malhas-territoriais/15774-malhas.html)
Download direto: https://geoftp.ibge.gov.br/organizacao_do_territorio/malhas_territoriais/malhas_municipais/municipio_2023/UFs/MG/MG_Municipios_2023.zip

Este script:
1. Baixa o shapefile oficial do IBGE para MG
2. Converte para GeoJSON
3. Filtra apenas campos essenciais
4. Salva em apps/api/src/agrodigital/data/real/municipalities_mg.geojson
"""

import zipfile
import geopandas as gpd
import requests
from pathlib import Path
import tempfile
import shutil
import json

IBGE_URL = "https://geoftp.ibge.gov.br/organizacao_do_territorio/malhas_territoriais/malhas_municipais/municipio_2023/UFs/MG/MG_Municipios_2023.zip"
OUTPUT_PATH = Path(__file__).parent.parent / "apps/api/src/agrodigital/data/real/municipalities_mg.geojson"

def download_ibge_mg():
    """Download and process IBGE municipal mesh for Minas Gerais."""
    print("Baixando malha municipal do IBGE para Minas Gerais...")
    
    with tempfile.TemporaryDirectory() as tmpdir:
        tmpdir = Path(tmpdir)
        zip_path = tmpdir / "MG_Municipios_2023.zip"
        
        # Download
        print(f"Downloading from {IBGE_URL}...")
        response = requests.get(IBGE_URL, stream=True, timeout=300)
        response.raise_for_status()
        
        with open(zip_path, "wb") as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)
        
        print(f"Downloaded {zip_path.stat().st_size / 1024 / 1024:.1f} MB")
        
        # Extract
        extract_dir = tmpdir / "extracted"
        extract_dir.mkdir()
        
        with zipfile.ZipFile(zip_path, "r") as z:
            z.extractall(extract_dir)
        
        # Find shapefile
        shp_files = list(extract_dir.rglob("*.shp"))
        if not shp_files:
            raise FileNotFoundError("No .shp file found in extracted zip")
        
        shp_path = shp_files[0]
        print(f"Found shapefile: {shp_path}")
        
        # Read with geopandas
        print("Reading shapefile with geopandas...")
        gdf = gpd.read_file(shp_path)
        print(f"Loaded {len(gdf)} municipalities")
        print(f"CRS: {gdf.crs}")
        print(f"Columns: {list(gdf.columns)}")
        
        # Ensure CRS is WGS84 (EPSG:4326)
        if gdf.crs != "EPSG:4326":
            print("Converting to EPSG:4326...")
            gdf = gdf.to_crs("EPSG:4326")
        
        # Select and rename essential columns
        # IBGE columns typically: NM_MUN, CD_MUN, SIGLA_UF, etc.
        cols_map = {}
        for col in gdf.columns:
            col_lower = col.lower()
            if "nm_mun" in col_lower or "nome" in col_lower:
                cols_map[col] = "name"
            elif "cd_mun" in col_lower or "codigo" in col_lower:
                cols_map[col] = "code"
            elif col_lower == "sigla_uf" or col_lower == "sigla" or col_lower == "uf":
                cols_map[col] = "state"
            # Avoid duplicate state mapping - only map CD_UF (code), not NM_UF (name)
            elif col_lower == "cd_uf":
                cols_map[col] = "state_code"
        
        gdf = gdf.rename(columns=cols_map)
        
        # Ensure required columns exist
        if "name" not in gdf.columns:
            # Try to find name column
            for col in gdf.columns:
                if gdf[col].dtype == "object" and "municip" in col.lower():
                    gdf = gdf.rename(columns={col: "name"})
                    break
        
        if "state" not in gdf.columns:
            gdf["state"] = "MG"
        
        # Add metadata - use different names to avoid duplicates
        gdf["source_name"] = "IBGE - Malha Municipal 2023"
        gdf["source_url"] = IBGE_URL
        gdf["observed_at"] = "2023-12-31"
        gdf["license"] = "Licença Aberta IBGE - Compatível com CC BY 4.0"
        gdf["validation_status"] = "validated"
        
        # Keep only essential columns
        keep_cols = ["name", "state", "geometry", "source_name", "source_url", "observed_at", "license", "validation_status"]
        if "code" in gdf.columns:
            keep_cols.insert(1, "code")
        
        gdf = gdf[keep_cols]
        
        # Validate geometries
        print("Validating geometries...")
        invalid = gdf[~gdf.geometry.is_valid]
        if len(invalid) > 0:
            print(f"Fixing {len(invalid)} invalid geometries...")
            gdf.loc[invalid.index, "geometry"] = gdf.loc[invalid.index].geometry.buffer(0)
        
        # Remove empty geometries
        gdf = gdf[~gdf.geometry.is_empty]
        
        print(f"Final count: {len(gdf)} municipalities")
        
        # Save as GeoJSON
        OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
        print(f"Saving to {OUTPUT_PATH}...")
        gdf.to_file(OUTPUT_PATH, driver="GeoJSON")
        
        # Also save a summary
        summary = {
            "type": "FeatureCollection",
            "metadata": {
                "source": "IBGE - Malha Municipal 2023",
                "source_url": IBGE_URL,
                "state": "MG",
                "feature_count": len(gdf),
                "crs": "EPSG:4326",
                "license": "Licença Aberta IBGE - Compatível com CC BY 4.0",
                "downloaded_at": "2026-12-16T00:00:00Z",
                "validation_status": "validated"
            },
            "features": json.loads(gdf.to_json())["features"]
        }
        
        with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
            json.dump(summary, f, ensure_ascii=False, indent=2)
        
        print(f"✅ Saved {len(gdf)} municipalities to {OUTPUT_PATH}")
        return len(gdf)

if __name__ == "__main__":
    try:
        count = download_ibge_mg()
        print(f"\n✅ Sucesso! {count} municípios de MG salvos em {OUTPUT_PATH}")
    except Exception as e:
        print(f"\n❌ Erro: {e}")
        import traceback
        traceback.print_exc()
        exit(1)