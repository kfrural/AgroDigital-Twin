#!/usr/bin/env python3
"""Generate SVG placeholder images for all showcase panels."""

from pathlib import Path

OUTPUT_DIR = Path(__file__).resolve().parents[1] / "apps" / "web" / "public" / "showcase"

PANELS = [
    ("perimetro", "Perímetro da propriedade", "Área 86,4 ha · Perímetro 3.820 m"),
    ("mapa3d", "Mapa 3D navegável", "Relevo exagerado 3× · Edifícios extrudados · Navegação livre"),
    ("demarcacao", "Editor de demarcação", "Snap a vértices · Divisão automática · Memorial descritivo"),
    ("talhoes", "Gestão de talhões", "Safras · Rotação · Insumos · Produtividade por área"),
    ("hidrica", "Recursos hídricos", "Nascentes · Açudes · Pivôs · Outorgas · Qualidade"),
    ("estoque", "Estoque & Insumos", "Lotes · Validades · Fornecedores · Alertas de reposição"),
    ("piquetes", "Piquetes & Pastagem", "Rodízio · Capacidade de suporte · Lotação · Descanso"),
    ("construcoes", "Construções & Infraestrutura", "Benfeitorias · Cercas · Estradas · Rede elétrica"),
    ("manejo", "Manejo Animal", "Rebanho · Sanidade · Vacinação · IATF · Pesagens"),
    ("planejamento", "Planejamento de Safra", "Janelas · Sucessão · Custos · Receita projetada"),
    ("financeiro", "Financeiro Rural", "Centros de custo · DRE por talhão · EBITDA · Ponto de equilíbrio"),
    ("maquinas", "Máquinas & Operações", "Telemetria · Manutenção · Consumo · Logística de campo"),
    ("clima", "Clima & Alertas", "Estação virtual · Previsão 15d · Alertas geada/seca/chuva"),
    ("satelite", "Satélite & NDVI", "Sentinel-2 10m · Séries NDVI/EVI · Zoneamento · Anomalias"),
    ("solo", "Solo & Fertilidade", "Grade geo-referenciada · Krigagem · Prescrição VRT"),
    ("relatorios", "Relatórios Técnicos", "CAR · Inventário florestal · Laudo pericial · Assinatura digital"),
    ("mobile", "App Móvel (Campo)", "Offline · GPS · Fotos georreferenciadas · Sincronização"),
    ("dashboard", "Dashboard Executivo", "Multi-fazenda · KPIs · Drill-down · Compliance"),
    ("integracao", "Integrações & API", "ERP · NF-e · CAR/SICAR · Certificadoras · Webhooks"),
    ("desenho", "Desenho Técnico", "Escala · Rótulos · Grade métrica · Impressão"),
    ("camadas", "Camadas Base", "Vegetação · Água · Relevo · Fonte e data"),
    ("analise", "Análise & Relatório", "Comparativo · Séries · Conclusão técnica"),
    ("observacoes", "Observações", "NDVI · NDWI · Clima · Rastreabilidade"),
    ("exportacao", "Exportação GeoJSON", "RFC 7946 · SRID 4326 · Atributos completos"),
]


def generate_svg(title: str, subtitle: str) -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1000" viewBox="0 0 1440 1000">
  <rect width="1440" height="1000" fill="#eef3ed"/>
  <rect x="60" y="60" width="1320" height="880" rx="12" fill="#fbfcfa" stroke="#d4ddd6" stroke-width="2"/>
  <text x="720" y="280" text-anchor="middle" font-family="IBM Plex Sans, Arial, sans-serif" font-size="36" font-weight="600" fill="#17231d">{title}</text>
  <text x="720" y="340" text-anchor="middle" font-family="IBM Plex Sans, Arial, sans-serif" font-size="18" fill="#52635a">{subtitle}</text>
  <g transform="translate(720, 500)">
    <rect x="-120" y="-80" width="240" height="160" rx="8" fill="none" stroke="#c8d4cc" stroke-width="2" stroke-dasharray="8,6"/>
    <circle cx="0" cy="0" r="28" fill="none" stroke="#c8d4cc" stroke-width="2"/>
    <path d="M0 -24v48M-24 0h48" stroke="#c8d4cc" stroke-width="2" stroke-linecap="round"/>
  </g>
  <text x="720" y="720" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="12" fill="#7b8a82">Simulação — dados gerados para demonstração</text>
</svg>'''


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for slug, title, subtitle in PANELS:
        svg_content = generate_svg(title, subtitle)
        dest = OUTPUT_DIR / f"{slug}.svg"
        dest.write_text(svg_content, encoding="utf-8")
        print(f"Generated {dest}")
    print(f"\nTotal: {len(PANELS)} placeholders created in {OUTPUT_DIR}")


if __name__ == "__main__":
    main()