#!/usr/bin/env python3
from __future__ import annotations

from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "apps" / "web" / "public" / "showcase"

W, H = 1440, 900
FONT = "IBM Plex Sans, Arial, sans-serif"
MONO = "IBM Plex Mono, monospace"
INK = "#17231d"
MUTED = "#5a6a62"
LINE = "#d7e1da"
BG = "#f3f6f3"
PAPER = "#fbfcfa"
GREEN = "#1f5c45"
GREEN_SOFT = "#e7efe9"
AMBER = "#b8872a"
AMBER_SOFT = "#f7f0df"
RED = "#b35a4a"
BLUE = "#4f7fa8"
BLUE_SOFT = "#eaf1f6"


def esc(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def shell(title: str, subtitle: str, body: str, badge: str = "Simulação — exemplo visual") -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <defs>
    <style>
      .t {{ font-family: {FONT}; fill: {INK}; }}
      .m {{ font-family: {FONT}; fill: {MUTED}; }}
      .mono {{ font-family: {MONO}; fill: {MUTED}; }}
    </style>
  </defs>
  <rect width="{W}" height="{H}" fill="{BG}"/>
  <rect x="0" y="0" width="{W}" height="72" fill="{PAPER}" stroke="{LINE}"/>
  <circle cx="44" cy="36" r="14" fill="none" stroke="{GREEN}" stroke-width="1.5"/>
  <path d="M44 24v24M32 36h24M38 30l12 12M50 30l-12 12" stroke="{GREEN}" stroke-width="1.2" opacity=".5"/>
  <text x="68" y="34" class="t" font-size="18" font-weight="600">AgroDigital Twin</text>
  <text x="68" y="52" class="m" font-size="11">Fazenda Boa Esperança (Simulado) · Luís Eduardo Magalhães/BA</text>
  <rect x="1180" y="20" width="220" height="32" rx="6" fill="{GREEN_SOFT}" stroke="#c9d8d1"/>
  <text x="1290" y="41" text-anchor="middle" font-family="{FONT}" font-size="12" fill="{GREEN}">{esc(badge)}</text>
  <text x="40" y="118" class="t" font-size="30" font-weight="600">{esc(title)}</text>
  <text x="40" y="144" class="m" font-size="14">{esc(subtitle)}</text>
  {body}
</svg>'''


def card(x, y, w, h, title="", value="", sub="", accent=GREEN):
    t = f'<text x="{x+20}" y="{y+32}" class="m" font-size="12">{esc(title)}</text>' if title else ''
    v = f'<text x="{x+20}" y="{y+68}" class="t" font-size="34" font-weight="600">{esc(value)}</text>' if value else ''
    s = f'<text x="{x+20}" y="{y+92}" font-family="{FONT}" font-size="12" fill="{accent}">{esc(sub)}</text>' if sub else ''
    return f'''<g>
  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{PAPER}" stroke="{LINE}"/>
  <rect x="{x}" y="{y}" width="{w}" height="4" rx="10" fill="{accent}" opacity=".7"/>
  {t}{v}{s}
</g>'''


def panel(x, y, w, h, title=""):
    t = f'<text x="{x+20}" y="{y+30}" class="t" font-size="14" font-weight="600">{esc(title)}</text>' if title else ''
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{PAPER}" stroke="{LINE}"/>{t}'


def bar_chart(x, y, w, h, labels, values, color=GREEN, maxv=None):
    maxv = maxv or max(values) or 1
    bw = (w - 60) / max(len(values), 1)
    parts = [f'<line x1="{x+40}" y1="{y+h-30}" x2="{x+w-10}" y2="{y+h-30}" stroke="{LINE}"/>']
    for i, (lab, val) in enumerate(zip(labels, values)):
        bh = (h - 70) * (val / maxv)
        bx = x + 45 + i * bw
        parts.append(f'<rect x="{bx:.0f}" y="{y+h-30-bh:.0f}" width="{bw*0.55:.0f}" height="{bh:.0f}" rx="4" fill="{color}" opacity=".75"/>')
        parts.append(f'<text x="{bx + bw*0.28:.0f}" y="{y+h-12}" text-anchor="middle" class="m" font-size="11">{esc(lab)}</text>')
        parts.append(f'<text x="{bx + bw*0.28:.0f}" y="{y+h-38-bh:.0f}" text-anchor="middle" class="mono" font-size="10">{val}</text>')
    return "\n".join(parts)


def line_chart(x, y, w, h, points, color=GREEN, ylabels=None):
    # points: list of (label, value)
    if not points: return ''
    pts2 = [(lab, float(val)) for lab, val in points]
    points = pts2
    vals = [p[1] for p in points]
    minv, maxv = min(vals), max(vals)
    rng = (maxv - minv) or 1
    px0, py0, pw, ph = x+50, y+20, w-70, h-60
    parts = [f'<line x1="{px0}" y1="{py0+ph}" x2="{px0+pw}" y2="{py0+ph}" stroke="{LINE}"/>',
             f'<line x1="{px0}" y1="{py0}" x2="{px0}" y2="{py0+ph}" stroke="{LINE}"/>']
    coords = []
    for i,(lab,val) in enumerate(points):
        px = px0 + (i/(len(points)-1 if len(points)>1 else 1))*pw
        py = py0 + ph - ((val-minv)/rng)*ph
        coords.append((px,py))
        parts.append(f'<text x="{px:.0f}" y="{py0+ph+18}" text-anchor="middle" class="m" font-size="10">{esc(lab)}</text>')
    pts = " ".join(f"{px:.1f},{py:.1f}" for px,py in coords)
    parts.append(f'<polyline points="{pts}" fill="none" stroke="{color}" stroke-width="2.5"/>')
    for px,py in coords:
        parts.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="3.5" fill="{color}"/>')
    return "\n".join(parts)


def table(x, y, w, headers, rows, col_widths=None):
    parts = [f'<rect x="{x}" y="{y}" width="{w}" height="{34 + len(rows)*34}" rx="8" fill="{PAPER}" stroke="{LINE}"/>']
    col_widths = col_widths or [w/len(headers)]*len(headers)
    cx = x + 16
    for i,h in enumerate(headers):
        parts.append(f'<text x="{cx}" y="{y+22}" class="m" font-size="11" font-weight="600">{esc(h)}</text>')
        cx += col_widths[i]
    parts.append(f'<line x1="{x}" y1="{y+34}" x2="{x+w}" y2="{y+34}" stroke="{LINE}"/>')
    for r,row in enumerate(rows):
        ry = y + 56 + r*34
        if r % 2 == 1:
            parts.append(f'<rect x="{x+1}" y="{ry-18}" width="{w-2}" height="34" fill="#f7f9f7"/>')
        cx = x + 16
        for i,cell in enumerate(row):
            color = INK
            if isinstance(cell, tuple):
                cell, color = cell
            parts.append(f'<text x="{cx}" y="{ry}" font-family="{FONT}" font-size="12" fill="{color}">{esc(str(cell))}</text>')
            cx += col_widths[i]
    return "\n".join(parts)


def map_mock(x, y, w, h, label="Imagem de satélite (simulada)"):
    # stylized farm map
    return f'''<g>
  <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#dce8d7" stroke="{LINE}"/>
  <rect x="{x+10}" y="{y+10}" width="{w-20}" height="{h-20}" rx="6" fill="#c9dabb"/>
  <path d="M{x+w*0.15},{y+h*0.2} L{x+w*0.75},{y+h*0.18} L{x+w*0.82},{y+h*0.55} L{x+w*0.7},{y+h*0.8} L{x+w*0.25},{y+h*0.82} L{x+w*0.12},{y+h*0.5} Z" fill="none" stroke="#f4f7f2" stroke-width="3"/>
  <path d="M{x+w*0.15},{y+h*0.2} L{x+w*0.75},{y+h*0.18} L{x+w*0.52},{y+h*0.5} L{x+w*0.25},{y+h*0.82} L{x+w*0.12},{y+h*0.5} Z" fill="#b7d19a" fill-opacity=".55" stroke="#8fb06a" stroke-width="1.5"/>
  <path d="M{x+w*0.52},{y+h*0.5} L{x+w*0.75},{y+h*0.18} L{x+w*0.82},{y+h*0.55} L{x+w*0.7},{y+h*0.8} Z" fill="#d9c98a" fill-opacity=".55" stroke="#c4aa5a" stroke-width="1.5"/>
  <path d="M{x+w*0.25},{y+h*0.82} L{x+w*0.52},{y+h*0.5} L{x+w*0.7},{y+h*0.8} Z" fill="#9fc48a" fill-opacity=".55" stroke="#7da86a" stroke-width="1.5"/>
  <ellipse cx="{x+w*0.45}" cy="{y+h*0.58}" rx="{w*0.06}" ry="{h*0.04}" fill="#7fb6d9" opacity=".8"/>
  <path d="M{x+w*0.82},{y+h*0.25} Q{x+w*0.6},{y+h*0.45} {x+w*0.45},{y+h*0.58} Q{x+w*0.35},{y+h*0.72} {x+w*0.2},{y+h*0.85}" fill="none" stroke="#6aa7ce" stroke-width="3"/>
  <rect x="{x+w*0.58}" y="{y+h*0.36}" width="{w*0.04}" height="{h*0.03}" rx="2" fill="#d8d2c8" stroke="#a89f90"/>
  <text x="{x+w*0.6}" y="{y+h*0.36-4}" text-anchor="middle" font-family="{FONT}" font-size="10" fill="#5a5045">Sede</text>
  <text x="{x+20}" y="{y+h-16}" font-family="{FONT}" font-size="11" fill="#4f5f4a">{esc(label)}</text>
  <rect x="{x+w-170}" y="{y+16}" width="154" height="74" rx="6" fill="#fbfcfa" stroke="{LINE}"/>
  <text x="{x+w-160}" y="{y+36}" font-family="{FONT}" font-size="10" fill="{MUTED}">Camadas</text>
  <rect x="{x+w-160}" y="{y+44}" width="10" height="10" rx="2" fill="#b7d19a" stroke="#8fb06a"/><text x="{x+w-145}" y="{y+53}" font-family="{FONT}" font-size="10" fill="{INK}">Lavoura</text>
  <rect x="{x+w-160}" y="{y+60}" width="10" height="10" rx="2" fill="#9fc48a" stroke="#7da86a"/><text x="{x+w-145}" y="{y+69}" font-family="{FONT}" font-size="10" fill="{INK}">Pastagem</text>
  <rect x="{x+w-95}" y="{y+44}" width="10" height="10" rx="2" fill="#7fb6d9"/><text x="{x+w-80}" y="{y+53}" font-family="{FONT}" font-size="10" fill="{INK}">Água</text>
  <rect x="{x+w-95}" y="{y+60}" width="10" height="10" rx="2" fill="#d8d2c8" stroke="#a89f90"/><text x="{x+w-80}" y="{y+69}" font-family="{FONT}" font-size="10" fill="{INK}">Sede</text>
</g>'''

def p_mapa3d():
    # isometric 3D terrain illustration
    iso = []
    # ground/base
    iso.append('<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#eaf2ea"/><stop offset="100%" stop-color="#d7e6d5"/></linearGradient></defs>')
    iso.append('<rect x="40" y="170" width="920" height="660" rx="12" fill="url(#sky)" stroke="#d7e1da"/>')
    # terrain layers (isometric)
    # back hill
    iso.append('<polygon points="180,620 500,420 820,560 820,640 180,700" fill="#9fba86" opacity=".55"/>')
    iso.append('<polygon points="500,420 820,560 820,640 500,500" fill="#86a86f" opacity=".35"/>')
    # mid terrain block
    iso.append('<polygon points="120,560 420,390 760,520 760,600 420,680 120,640" fill="#b7cf9a" stroke="#8fae72" stroke-width="1"/>')
    iso.append('<polygon points="420,390 760,520 760,600 420,470" fill="#96b07a" stroke="#8fae72" stroke-width="1"/>')
    iso.append('<polygon points="120,560 420,390 420,470 120,640" fill="#a9c38d" stroke="#8fae72" stroke-width="1"/>')
    # top plateau (farm area)
    iso.append('<polygon points="200,500 450,360 700,460 700,500 450,620 200,560" fill="#c8dba8" stroke="#9ab07a" stroke-width="1.2"/>')
    iso.append('<polygon points="450,360 700,460 700,500 450,400" fill="#aeca8e" stroke="#9ab07a" stroke-width="1"/>')
    iso.append('<polygon points="200,500 450,360 450,400 200,540" fill="#bfd3a0" stroke="#9ab07a" stroke-width="1"/>')
    # field plots on top
    iso.append('<polygon points="260,490 430,395 560,450 390,545" fill="#dbe89b" fill-opacity=".85" stroke="#b8c96a" stroke-width="1"/>')
    iso.append('<text x="400" y="475" text-anchor="middle" font-family="IBM Plex Sans, Arial, sans-serif" font-size="11" font-weight="600" fill="#5a6a2a">Talhão 1 · Soja</text>')
    iso.append('<polygon points="390,545 560,450 660,490 490,585" fill="#e8d98f" fill-opacity=".85" stroke="#c9b85a" stroke-width="1"/>')
    iso.append('<text x="520" y="525" text-anchor="middle" font-family="IBM Plex Sans, Arial, sans-serif" font-size="11" font-weight="600" fill="#6a5a1f">Talhão 2 · Milho</text>')
    iso.append('<polygon points="240,520 390,545 490,585 340,560" fill="#b7d89a" fill-opacity=".85" stroke="#8fb06a" stroke-width="1"/>')
    iso.append('<text x="360" y="555" text-anchor="middle" font-family="IBM Plex Sans, Arial, sans-serif" font-size="10" font-weight="600" fill="#3f6a3a">Pastagem</text>')
    # river
    iso.append('<path d="M700,470 C620,500 560,520 500,560 C450,590 380,610 300,640" fill="none" stroke="#6aaed6" stroke-width="5" stroke-linecap="round"/>')
    iso.append('<path d="M700,470 C620,500 560,520 500,560 C450,590 380,610 300,640" fill="none" stroke="#9fd0ee" stroke-width="2" stroke-linecap="round"/>')
    iso.append('<text x="610" y="545" font-family="IBM Plex Sans, Arial, sans-serif" font-size="10" fill="#3f78a8">Córrego</text>')
    # reservoir
    iso.append('<ellipse cx="470" cy="500" rx="28" ry="12" fill="#7fc0e3" stroke="#5aa3c8" stroke-width="1"/>')
    iso.append('<ellipse cx="470" cy="497" rx="24" ry="9" fill="#a6d8f2" opacity=".7"/>')
    # house (extruded)
    iso.append('<polygon points="520,430 550,416 580,430 550,444" fill="#d9d2c6" stroke="#a89f90" stroke-width="1"/>') # roof
    iso.append('<polygon points="520,430 550,444 550,468 520,454" fill="#cfc6b8" stroke="#a89f90" stroke-width="1"/>') # left wall
    iso.append('<polygon points="550,444 580,430 580,454 550,468" fill="#bfb5a5" stroke="#a89f90" stroke-width="1"/>') # right wall
    iso.append('<text x="550" y="410" text-anchor="middle" font-family="IBM Plex Sans, Arial, sans-serif" font-size="10" fill="#5a5045">Sede</text>')
    # fence line
    iso.append('<path d="M260,490 L390,545 L490,585" fill="none" stroke="#8a7a60" stroke-width="1.5" stroke-dasharray="5 3"/>')
    # contour lines on terrain
    for off,op in [(0,.35),(30,.25),(60,.18)]:
        iso.append(f'<path d="M150,{620-off} C300,{590-off} 450,{560-off} 620,{585-off} C700,{600-off} 760,{610-off} 820,{600-off}" fill="none" stroke="#7f996a" stroke-width="1" opacity="{op}"/>')
    # north arrow
    iso.append('<circle cx="900" cy="230" r="22" fill="#fbfcfa" stroke="#d7e1da"/>')
    iso.append('<polygon points="900,214 906,236 900,232 894,236" fill="#1f5c45"/>')
    iso.append('<text x="900" y="252" text-anchor="middle" font-family="IBM Plex Sans, Arial, sans-serif" font-size="9" font-weight="700" fill="#1f5c45">N</text>')
    # vertical scale
    iso.append('<line x1="110" y1="420" x2="110" y2="700" stroke="#8a9a8f" stroke-width="1"/>')
    for yv,lv in [(420,"824 m"),(490,"818 m"),(560,"812 m"),(630,"808 m"),(700,"806 m")]:
        iso.append(f'<line x1="106" y1="{yv}" x2="114" y2="{yv}" stroke="#8a9a8f" stroke-width="1"/><text x="102" y="{yv+4}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="9" fill="#6a7b73">{lv}</text>')
    iso.append('<text x="85" y="560" transform="rotate(-90 85 560)" text-anchor="middle" font-family="IBM Plex Sans, Arial, sans-serif" font-size="10" fill="#6a7b73">Elevação</text>')
    # shadow under house
    iso.append('<ellipse cx="552" cy="470" rx="30" ry="8" fill="#6a7a5a" opacity=".15"/>')

    body = "\n".join(iso)
    # right side panels
    body += panel(980,170,420,210,"Camadas exibidas")
    layers = [("Modelo de elevação (MDE)","#9fc48a"),("Talhões (uso do solo)","#dbe89b"),("Hidrografia","#7fc0e3"),("Construções 3D","#cfc6b8"),("Curvas de nível","#8fae72")]
    for i,(l,c) in enumerate(layers):
        body += f'<rect x="1010" y="{215+i*30}" width="14" height="14" rx="3" fill="{c}" stroke="#cfd8d2"/><text x="1032" y="{227+i*30}" font-family="{FONT}" font-size="13" fill="{INK}">{l}</text>'
    body += panel(980,400,420,190,"Perfil de elevação")
    # profile chart
    body += '<polyline points="1020,555 1080,535 1145,500 1210,510 1275,530 1340,548 1365,540" fill="none" stroke="#1f5c45" stroke-width="2.5"/>'
    body += '<polygon points="1020,555 1080,535 1145,500 1210,510 1275,530 1340,548 1365,540 1365,570 1020,570" fill="#1f5c45" opacity=".08"/>'
    for cx,cy in [(1020,555),(1080,535),(1145,500),(1210,510),(1275,530),(1340,548),(1365,540)]:
        body += f'<circle cx="{cx}" cy="{cy}" r="3" fill="#1f5c45"/>'
    body += f'<line x1="1015" y1="570" x2="1375" y2="570" stroke="{LINE}"/>'
    body += f'<text x="1020" y="585" class="m" font-size="10">Oeste</text><text x="1180" y="585" class="m" font-size="10">Cume</text><text x="1355" y="585" class="m" font-size="10">Leste</text>'
    body += f'<text x="1010" y="430" class="m" font-size="12">Exagero vertical: 2,5× (visualização)</text>'
    body += panel(980,610,420,210,"Leitura do terreno (simulado)")
    for i,(k,v) in enumerate([("Altitude mín. / máx.","806 m / 824 m"),("Declividade média","3,2%"),("Área total","124,6 ha"),("Maior elevação","Cume nordeste")]):
        body += f'<text x="1010" y="{650+i*30}" class="m" font-size="13">{k}: <tspan fill="{INK}" font-weight="600">{v}</tspan></text>'
    body += '<text x="1010" y="790" font-family="IBM Plex Sans, Arial, sans-serif" font-size="11" fill="#7a6a52">Exemplo visual. Relevo/medidas simulados.</text>'
    return shell("Mapa 3D da propriedade", "Relevo, talhões, água e construções em visualização tridimensional (exemplo elaborado).", body)


def p_demarcacao():
    body = '<rect x="40" y="170" width="920" height="660" rx="12" fill="#eef3ee" stroke="#d7e1da"/>'
    # grid
    for gx in range(100,960,60):
        body += f'<line x1="{gx}" y1="200" x2="{gx}" y2="800" stroke="#dbe6de" stroke-width="1"/>'
    for gy in range(220,820,60):
        body += f'<line x1="70" y1="{gy}" x2="930" y2="{gy}" stroke="#dbe6de" stroke-width="1"/>'
    # satellite-like patches
    body += '<rect x="70" y="200" width="860" height="600" rx="6" fill="#cfdcc8" opacity=".35"/>'
    body += '<ellipse cx="520" cy="560" rx="90" ry="45" fill="#8ec0df" opacity=".45"/>'
    body += '<path d="M760,260 C650,380 580,430 520,560 C470,660 360,700 260,760" fill="none" stroke="#7bb4d8" stroke-width="10" opacity=".35"/>'
    # property polygon
    body += '<polygon points="220,320 700,300 800,470 760,700 360,730 170,560" fill="rgba(31,92,69,.07)" stroke="#1f5c45" stroke-width="2.5"/>'
    # internal divisions
    body += '<line x1="450" y1="315" x2="420" y2="720" stroke="#1f5c45" stroke-width="1.5" stroke-dasharray="6 4"/>'
    body += '<line x1="450" y1="315" x2="760" y2="700" stroke="#1f5c45" stroke-width="1.5" stroke-dasharray="6 4"/>'
    # vertices
    for i,(vx,vy,label) in enumerate([(220,320,"V1"),(700,300,"V2"),(800,470,"V3"),(760,700,"V4"),(360,730,"V5"),(170,560,"V6")]):
        fill = "#f4c542" if i==2 else "#fbfcfa"
        r = 8 if i==2 else 5
        body += f'<circle cx="{vx}" cy="{vy}" r="{r}" fill="{fill}" stroke="#1f5c45" stroke-width="2"/>'
        body += f'<text x="{vx+10}" y="{vy-10}" font-family="IBM Plex Mono, monospace" font-size="10" fill="#355247">{label}</text>'
    # active vertex tooltip
    body += '<rect x="815" y="430" width="120" height="52" rx="6" fill="#fffdf5" stroke="#d8c98a"/>'
    body += '<text x="828" y="450" font-family="IBM Plex Sans, Arial, sans-serif" font-size="11" fill="#6a5a1f">V3 (ativo)</text>'
    body += '<text x="828" y="468" font-family="IBM Plex Mono, monospace" font-size="10" fill="#5a4a15">-45.9305, -12.0955</text>'
    # measurements
    body += '<line x1="220" y1="292" x2="700" y2="272" stroke="#b8872a" stroke-width="1.2"/>'
    body += '<line x1="220" y1="286" x2="220" y2="298" stroke="#b8872a" stroke-width="1.2"/>'
    body += '<line x1="700" y1="266" x2="700" y2="278" stroke="#b8872a" stroke-width="1.2"/>'
    body += '<rect x="420" y="255" width="72" height="22" rx="4" fill="#fffaf0" stroke="#eadfbc"/>'
    body += '<text x="456" y="270" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" fill="#7a5a1a">1.240 m</text>'
    body += '<line x1="820" y1="470" x2="820" y2="700" stroke="#b8872a" stroke-width="1.2"/>'
    body += '<rect x="828" y="575" width="64" height="22" rx="4" fill="#fffaf0" stroke="#eadfbc"/>'
    body += '<text x="860" y="590" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" fill="#7a5a1a">980 m</text>'
    # area labels
    body += '<text x="340" y="470" font-family="IBM Plex Sans, Arial, sans-serif" font-size="13" font-weight="600" fill="#2f5a45">Talhão 1</text>'
    body += '<text x="340" y="488" font-family="IBM Plex Mono, monospace" font-size="10" fill="#527364">48,2 ha</text>'
    body += '<text x="560" y="450" font-family="IBM Plex Sans, Arial, sans-serif" font-size="13" font-weight="600" fill="#2f5a45">Talhão 2</text>'
    body += '<text x="560" y="468" font-family="IBM Plex Mono, monospace" font-size="10" fill="#527364">39,8 ha</text>'
    body += '<text x="520" y="640" font-family="IBM Plex Sans, Arial, sans-serif" font-size="13" font-weight="600" fill="#2f5a45">Talhão 3</text>'
    body += '<text x="520" y="658" font-family="IBM Plex Mono, monospace" font-size="10" fill="#527364">28,1 ha</text>'
    # compass/scale
    body += '<rect x="70" y="745" width="160" height="46" rx="6" fill="#fbfcfa" stroke="#d7e1da"/>'
    body += '<line x1="90" y1="768" x2="170" y2="768" stroke="#334" stroke-width="1.5"/>'
    body += '<line x1="90" y1="763" x2="90" y2="773" stroke="#334" stroke-width="1.5"/>'
    body += '<line x1="170" y1="763" x2="170" y2="773" stroke="#334" stroke-width="1.5"/>'
    body += '<text x="130" y="762" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#334">500 m</text>'
    body += panel(980,170,420,170,"Ferramentas de desenho")
    for i,t in enumerate(["Desenhar polígono","Mover vértice","Dividir área","Importar GeoJSON"]):
        fill = "#e7efe9" if i==0 else "#fbfcfa"
        body += f'<rect x="1010" y="{210+i*30}" width="180" height="24" rx="6" fill="{fill}" stroke="#d7e1da"/><text x="1100" y="{226+i*30}" text-anchor="middle" font-family="IBM Plex Sans, Arial, sans-serif" font-size="12" fill="#17231d">{t}</text>'
    body += panel(980,360,420,210,"Geometria da seleção")
    for i,(k,v,c) in enumerate([("Área","124,6 ha","#17231d"),("Perímetro","4.680 m","#17231d"),("Vértices","7","#17231d"),("Validação","Geometria válida","#1f5c45"),("SRID","EPSG:4326","#17231d")]):
        body += f'<text x="1010" y="{400+i*28}" font-family="IBM Plex Sans, Arial, sans-serif" font-size="13" fill="#5a6a62">{k}: <tspan fill="{c}" font-weight="600">{v}</tspan></text>'
    body += panel(980,590,420,230,"Camadas e snap")
    for i,(l,c) in enumerate([("Imagem de satélite","#b7d19a"),("Perímetro da propriedade","#f4f7f2"),("Divisão de talhões","#dbe89b"),("Malha de referência","#d7e1da"),("Rótulos de medida","#f7f0df")]):
        body += f'<rect x="1010" y="{635+i*30}" width="12" height="12" rx="2" fill="{c}" stroke="#cfd8d2"/><text x="1030" y="{646+i*30}" font-family="IBM Plex Sans, Arial, sans-serif" font-size="12" fill="#17231d">{l}</text>'
    body += '<text x="1010" y="800" font-family="IBM Plex Sans, Arial, sans-serif" font-size="11" fill="#7a6a52">Snap ativo: vértices e bordas</text>'
    return shell("Demarcação e desenho técnico", "Desenho por vértices sobre satélite, com medidas e divisão de talhões (exemplo).", body)


def p_talhoes():
    return shell("Talhões e uso do solo", "Áreas de cultivo organizadas por talhão, cultura e safra (exemplo visual).",
    f'''{map_mock(40,170,760,640,"Talhões sobre satélite (simulado)")}
    <text x="300" y="360" font-family="{FONT}" font-size="13" font-weight="600" fill="#2f5a2f">T1 · Soja</text>
    <text x="560" y="520" font-family="{FONT}" font-size="13" font-weight="600" fill="#6a5a1f">T2 · Milho</text>
    <text x="420" y="640" font-family="{FONT}" font-size="13" font-weight="600" fill="#3f6a3a">T3 · Pastagem</text>
    {panel(830,170,570,250,"Talhões (safra 2025/2026)")}
    {table(850,220,530,["Talhão","Cultura","Área (ha)","Status"],[
        ["T1 - Norte","Soja","48,2","Em desenvolvimento"],
        ["T2 - Centro","Milho","39,8","Plantio concluído"],
        ["T3 - Sul","Pastagem","28,1","Em uso"],
        ["Reserva/APP","Nativa","8,5","Preservação"],
    ],[140,120,90,160])}
    {panel(830,450,570,360,"Resumo da safra")}
    {card(850,500,160,110,"Área total","124,6 ha","3 talhões produtivos",GREEN)}
    {card(1030,500,160,110,"Cultivo","88,0 ha","soja + milho",AMBER)}
    {card(1210,500,160,110,"Pastagem","28,1 ha","rotacionada",BLUE)}
    <text x="850" y="660" class="m" font-size="12">Planejamento (simulado)</text>
    {bar_chart(840,670,540,130,["T1","T2","T3"],[72,65,88],GREEN,100)}
    ''' )

def p_hidrica():
    return shell("Recursos hídricos", "Nascentes, reservatórios, cursos d’água e pontos de uso (exemplo visual).",
    f'''{map_mock(40,170,760,640,"Hidrografia mapeada sobre satélite (simulada)")}
    <circle cx="520" cy="470" r="18" fill="none" stroke="{BLUE}" stroke-width="2"/><text x="545" y="468" font-family="{FONT}" font-size="11" fill="{BLUE}">Reservatório</text>
    <circle cx="760" cy="360" r="7" fill="{BLUE}"/><text x="772" y="358" font-family="{FONT}" font-size="11" fill="{BLUE}">Nascente</text>
    {panel(830,170,570,250,"Inventário hídrico")}
    {table(850,220,530,["Recurso","Tipo","Situação","Observação"],[
        ["Reservatório principal","Açude","Ativo","Volume estimado 42.000 m³"],
        ["Córrego do Buriti","Curso d'água","Preservado","APP demarcada"],
        ["Nascente N1","Nascente","Monitorada","Vistoria em 10/2026"],
        ["Ponto de captação","Bombeamento","Ativo","Irrigação Talhão 2"],
    ],[150,110,90,160])}
    {panel(830,450,570,170,"Indicadores (simulados)")}
    {card(850,500,160,100,"Recursos","4","mapeados",BLUE)}
    {card(1030,500,160,100,"APP hídrica","8,5 ha","delimitada",GREEN)}
    {card(1210,500,160,100,"Irrigação","39,8 ha","área atendida",AMBER)}
    {panel(830,650,570,160,"Nota")}
    <text x="860" y="695" class="m" font-size="13">Dados de exemplo para demonstração. Vazões/outorgas devem ser</text>
    <text x="860" y="715" class="m" font-size="13">confirmadas com medição e documentação oficial.</text>
    ''')


def p_estoque():
    return shell("Estoque e insumos", "Entradas, saídas, lotes e alertas de reposição (exemplo visual).",
    f'''{card(40,170,240,110,"Itens em estoque","128","23 categorias",GREEN)}
    {card(300,170,240,110,"Valor em estoque","R$ 284.500","estimado (simulado)",AMBER)}
    {card(560,170,240,110,"Alertas","3","reposições sugeridas",RED)}
    {card(820,170,240,110,"Vencimentos (30d)","2","lotes a conferir",AMBER)}
    {panel(40,310,760,500,"Movimentações recentes")}
    {table(60,360,720,["Item","Tipo","Qtd.","Local","Data","Status"],[
        ["Semente soja BMX","Entrada","120 sc","Galpão 1","02/12/2026",("OK",GREEN)],
        ["Ureia 45%","Saída","40 sc","Talhão 2","03/12/2026",("OK",GREEN)],
        ["Glifosato 480 SL","Saída","60 L","Talhão 1","05/12/2026",("OK",GREEN)],
        ["Calcário dolomítico","Entrada","30 t","Pátio","08/12/2026",("OK",GREEN)],
        ["Diesel S10","Saída","850 L","Tanque","10/12/2026",("Baixo estoque",RED)],
        ["Semente milho","Entrada","45 sc","Galpão 1","11/12/2026",("OK",GREEN)],
        ["Adubo 05-25-25","Reserva","18 t","Galpão 2","12/12/2026",("A conferir",AMBER)],
    ],[170,70,60,80,100,120])}
    {panel(830,310,570,240,"Consumo por categoria (mês)")}
    {bar_chart(840,350,540,180,["Sementes","Fertiliz.","Defensivos","Combust.","Peças"],[35,62,48,71,18],GREEN,100)}
    {panel(830,580,570,230,"Alertas")}
    <rect x="860" y="630" width="510" height="44" rx="8" fill="#fff7f6" stroke="#ead4d1"/>
    <text x="880" y="657" font-family="{FONT}" font-size="13" fill="{RED}">Diesel S10 abaixo do mínimo (850 L restantes)</text>
    <rect x="860" y="686" width="510" height="44" rx="8" fill="#fffaf0" stroke="#efe4c8"/>
    <text x="880" y="713" font-family="{FONT}" font-size="13" fill="#8a6518">Lote de herbicida vence em 18 dias</text>
    <rect x="860" y="742" width="510" height="44" rx="8" fill="#fffaf0" stroke="#efe4c8"/>
    <text x="880" y="769" font-family="{FONT}" font-size="13" fill="#8a6518">Adubo 05-25-25: confirmar quantidade física</text>
    ''')


def p_piquetes():
    return shell("Piquetes e pastagem", "Divisões, lotação e rodízio com base na área (exemplo visual).",
    f'''{map_mock(40,170,760,640,"Piquetes sobre satélite (simulado)")}
    <text x="420" y="640" font-family="{FONT}" font-size="13" font-weight="600" fill="#2f5a2f">P1 · P2 · P3</text>
    {panel(830,170,570,250,"Piquetes")}
    {table(850,220,530,["Piquete","Área (ha)","Lote","Situação"],[
        ["P1","9,2","Bovinos A (32)","Ocupado"],
        ["P2","9,5","—","Descanso (12 dias)"],
        ["P3","9,4","Bovinos B (28)","Ocupado"],
        ["Reserva","8,5","—","Preservação"],
    ],[120,80,140,170])}
    {card(40,830,220,0,"","", "",GREEN)}
    {panel(830,450,570,170,"Indicadores")}
    {card(850,500,160,100,"Lotação","2,1 UA/ha","média atual",GREEN)}
    {card(1030,500,160,100,"Descanso","12 dias","piquete P2",BLUE)}
    {card(1210,500,160,100,"Ocupação","66%","dos piquetes",AMBER)}
    {panel(830,650,570,160,"Sugestão (apoio)")}
    <text x="860" y="695" class="m" font-size="13">Rodízio previsto: mover lote A para P2 em ~3 dias.</text>
    <text x="860" y="718" class="m" font-size="13">Indicação de apoio — confirmar condição da pastagem em campo.</text>
    ''')


def p_construcoes():
    return shell("Construções e benfeitorias", "Sede, galpões, cercas e infraestrutura mapeados (exemplo visual).",
    f'''{map_mock(40,170,760,640,"Infraestrutura da fazenda (simulada)")}
    {panel(830,170,570,300,"Benfeitorias cadastradas")}
    {table(850,220,530,["Estrutura","Tipo","Área/Ext.","Situação"],[
        ["Sede","Casa","180 m²","Bom"],
        ["Galpão de máquinas","Galpão","320 m²","Bom"],
        ["Curral","Manejo","450 m²","Revisar"],
        ["Cerca divisória","Cerca","2,4 km","Bom"],
        ["Estrada interna","Acesso","1,8 km","Regular"],
    ],[150,110,100,120])}
    {card(830,500,180,110,"Estruturas","5","cadastradas",GREEN)}
    {card(1030,500,180,110,"Cercas","2,4 km","mapeadas",BLUE)}
    {card(1230,500,170,110,"Estradas","1,8 km","internas",AMBER)}
    {panel(830,640,570,170,"Observação")}
    <text x="860" y="685" class="m" font-size="13">Cada benfeitoria pode ter fotos, documentos e histórico de manutenção.</text>
    <text x="860" y="708" class="m" font-size="13">Dados de exemplo (simulados) para demonstração do módulo.</text>
    ''')

def p_manejo():
    return shell("Manejo e operações", "Atividades registradas por área, data e responsável (exemplo visual).",
    f'''{panel(40,170,860,260,"Calendário de operações (dez/2026)")}
    {table(60,220,820,["Data","Atividade","Talhão/Área","Responsável","Status"],[
        ["02/12","Plantio","T2 - Milho","Equipe A",("Concluído",GREEN)],
        ["05/12","Aplicação defensivo","T1 - Soja","Equipe B",("Concluído",GREEN)],
        ["10/12","Adubação cobertura","T2 - Milho","Equipe A",("Em andamento",AMBER)],
        ["14/12","Manutenção cerca","Divisa sul","Equipe C",("Planejado",BLUE)],
        ["18/12","Vistoria pastagem","T3","Responsável",("Planejado",BLUE)],
    ],[90,170,150,120,140])}
    {panel(930,170,470,260,"Resumo")}
    {card(950,220,190,100,"Concluídas","2","neste mês",GREEN)}
    {card(1160,220,190,100,"Planejadas","3","próximos dias",BLUE)}
    <text x="950" y="370" class="m" font-size="13">Todas as atividades ficam vinculadas ao mapa e ao histórico.</text>
    {panel(40,460,1360,350,"Atividades por área (simulado)")}
    {bar_chart(70,510,900,270,["T1 Soja","T2 Milho","T3 Pastagem","Sede","Reservatório"],[8,12,5,3,2],GREEN,14)}
    <text x="1050" y="560" class="t" font-size="14" font-weight="600">Registro rastreável</text>
    <text x="1050" y="590" class="m" font-size="13">• Quem executou</text>
    <text x="1050" y="615" class="m" font-size="13">• Quando executou</text>
    <text x="1050" y="640" class="m" font-size="13">• Em qual talhão/área</text>
    <text x="1050" y="665" class="m" font-size="13">• Insumos utilizados</text>
    ''')


def p_planejamento():
    return shell("Planejamento agrícola", "Planejamento por safra com visão de área e custos (exemplo visual).",
    f'''{panel(40,170,1360,170,"Safra 2026/2027 (planejada)")}
    {card(60,210,200,110,"Área planejada","116,1 ha","produtiva",GREEN)}
    {card(280,210,200,110,"Custo estimado","R$ 612 mil","simulado",AMBER)}
    {card(500,210,200,110,"Receita estimada","R$ 980 mil","simulado",BLUE)}
    {card(720,210,200,110,"Margem estimada","37,5%","indicativa",GREEN)}
    <text x="960" y="250" class="m" font-size="12">Valores fictícios para demonstração do fluxo.</text>
    <text x="960" y="275" class="m" font-size="12">Não representam recomendação econômica.</text>
    {panel(40,370,860,440,"Cronograma por talhão")}
    {table(60,420,820,["Talhão","Cultura","Janela","Operação principal","Status"],[
        ["T1 - Norte","Soja","Out-Nov","Plantio + adubação",("Planejado",BLUE)],
        ["T2 - Centro","Milho","Fev-Mar","Plantio safrinha",("Planejado",BLUE)],
        ["T3 - Sul","Pastagem","Ano todo","Rotação de lotes",("Em andamento",AMBER)],
        ["Reserva","Nativa","—","Preservação",("Ativo",GREEN)],
    ],[130,110,110,240,120])}
    {panel(930,370,470,440,"Distribuição planejada (ha)")}
    {bar_chart(950,430,430,300,["Soja","Milho","Pasto","Reserva"],[48.2,39.8,28.1,8.5],GREEN,60)}
    ''')


def p_financeiro():
    return shell("Financeiro da propriedade", "Receitas, custos e resultado por safra/atividade (exemplo visual).",
    f'''{card(40,170,240,110,"Receita (ano)","R$ 980 mil","simulado",GREEN)}
    {card(300,170,240,110,"Custos (ano)","R$ 612 mil","simulado",RED)}
    {card(560,170,240,110,"Resultado","R$ 368 mil","simulado",GREEN)}
    {card(820,170,240,110,"Custo/ha","R$ 4.910","média",AMBER)}
    {panel(40,310,760,500,"Resultado mensal (simulado)")}
    {bar_chart(60,360,720,400,["Jul","Ago","Set","Out","Nov","Dez","Jan","Fev"],[20,35,45,90,120,80,60,110],GREEN,140)}
    {panel(830,310,570,240,"Custos por categoria")}
    {table(850,360,530,["Categoria","Valor","%"],[
        ["Insumos","R$ 285 mil","46%"],
        ["Operações/Máquinas","R$ 142 mil","23%"],
        ["Mão de obra","R$ 98 mil","16%"],
        ["Outros","R$ 87 mil","15%"],
    ],[220,150,100])}
    {panel(830,580,570,230,"Nota")}
    <text x="860" y="630" class="m" font-size="13">Painel financeiro de demonstração, com valores fictícios.</text>
    <text x="860" y="655" class="m" font-size="13">O objetivo é mostrar como o módulo organiza a informação</text>
    <text x="860" y="680" class="m" font-size="13">por período e por área quando conectado aos dados reais.</text>
    ''')


def p_maquinas():
    return shell("Máquinas e frotas", "Equipamentos, uso e manutenção (exemplo visual).",
    f'''{card(40,170,240,110,"Equipamentos","7","cadastrados",GREEN)}
    {card(300,170,240,110,"Em operação","4","hoje",BLUE)}
    {card(560,170,240,110,"Manutenções","2","próximas 15 dias",AMBER)}
    {card(820,170,240,110,"Horas/mês","186 h","simulado",GREEN)}
    {panel(40,310,1020,500,"Frota")}
    {table(60,360,980,["Equipamento","Tipo","Uso (mês)","Última manutenção","Próxima","Status"],[
        ["Trator 01","Trator","62 h","15/11/2026","15/01/2027",("Operacional",GREEN)],
        ["Trator 02","Trator","48 h","02/12/2026","02/02/2027",("Operacional",GREEN)],
        ["Pulverizador","Implemento","34 h","20/11/2026","20/12/2026",("Atenção",AMBER)],
        ["Colhedora","Colheitadeira","22 h","01/10/2026","10/12/2026",("Revisão",AMBER)],
        ["Caminhonete","Veículo","1.240 km","05/11/2026","05/02/2027",("Operacional",GREEN)],
    ],[170,140,100,150,140,150])}
    {panel(1080,310,320,500,"Uso por equipamento")}
    {bar_chart(1090,360,290,420,["T01","T02","Pulv","Colh"],[62,48,34,22],BLUE,80)}
    ''')

def p_clima():
    return shell("Clima e alertas", "Condições, chuva e alertas para apoiar decisão no campo (exemplo visual).",
    f'''{card(40,170,240,110,"Hoje","28°C","parcialmente nublado",AMBER)}
    {card(300,170,240,110,"Chuva (7 dias)","46 mm","acumulado previsto",BLUE)}
    {card(560,170,240,110,"Umidade do ar","62%","média",GREEN)}
    {card(820,170,240,110,"Alertas","1","atenção",AMBER)}
    {panel(40,310,760,500,"Chuva diária (mm) — exemplo")}
    {bar_chart(60,360,720,400,["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"],[0,4,18,12,8,4,0],BLUE,25)}
    {panel(830,310,570,240,"Próximos dias")}
    {table(850,360,530,["Dia","Condição","Máx/Mín","Chuva"],[
        ["Hoje","Parcialmente nublado","31° / 20°","0%"],
        ["Amanhã","Pancadas","29° / 21°","60%"],
        ["Sábado","Chuva fraca","27° / 20°","70%"],
        ["Domingo","Sol e nuvens","30° / 19°","10%"],
    ],[100,180,100,100])}
    {panel(830,580,570,230,"Alertas")}
    <rect x="860" y="630" width="510" height="50" rx="8" fill="#fffaf0" stroke="#efe4c8"/>
    <text x="880" y="652" font-family="{FONT}" font-size="13" fill="#8a6518">Atenção: possibilidade de chuva forte na quinta-feira.</text>
    <text x="880" y="670" font-family="{FONT}" font-size="11" fill="#8a6518">Dado de exemplo — confirmar com fonte meteorológica oficial.</text>
    ''')


def p_satelite():
    return shell("Índices de satélite (NDVI/NDWI)", "Acompanhamento por data e por área, como apoio de observação (exemplo visual).",
    f'''{panel(40,170,760,420,"Mapa NDVI (simulado)")}
    <rect x="60" y="220" width="720" height="340" rx="8" fill="#dce8d7"/>
    <path d="M150,260 L700,255 L740,480 L620,600 L250,610 L130,450 Z" fill="#8cc96a" opacity=".75" stroke="#6aa84a"/>
    <path d="M420,430 L700,255 L740,480 L620,600 Z" fill="#d8d06a" opacity=".75" stroke="#b8aa4a"/>
    <path d="M250,610 L420,430 L620,600 Z" fill="#7fbe72" opacity=".75" stroke="#5f9a52"/>
    <rect x="620" y="240" width="140" height="110" rx="6" fill="#fbfcfa" stroke="{LINE}"/>
    <text x="635" y="262" font-family="{FONT}" font-size="10" fill="{MUTED}">NDVI</text>
    <rect x="635" y="272" width="14" height="10" fill="#7fbe72"/><text x="655" y="281" font-family="{FONT}" font-size="10" fill="{INK}">0,60 - 0,80 (alto)</text>
    <rect x="635" y="288" width="14" height="10" fill="#d8d06a"/><text x="655" y="297" font-family="{FONT}" font-size="10" fill="{INK}">0,40 - 0,60 (médio)</text>
    <rect x="635" y="304" width="14" height="10" fill="#e0a86a"/><text x="655" y="313" font-family="{FONT}" font-size="10" fill="{INK}">&lt; 0,40 (atenção)</text>
    <text x="70" y="585" font-family="{FONT}" font-size="11" fill="{MUTED}">Camada de exemplo — não é diagnóstico</text>
    {panel(830,170,570,420,"Série NDVI por talhão (simulado)")}
    <polyline points="880,520 960,500 1040,450 1120,420 1200,400 1280,390 1360,400" fill="none" stroke="{GREEN}" stroke-width="2.5"/>
    <polyline points="880,540 960,530 1040,510 1120,500 1200,470 1280,460 1360,470" fill="none" stroke="{AMBER}" stroke-width="2.5"/>
    {"".join([f'<circle cx="{x}" cy="{y}" r="3" fill="{GREEN}"/>' for x,y in [(880,520),(960,500),(1040,450),(1120,420),(1200,400),(1280,390),(1360,400)]])}
    {"".join([f'<circle cx="{x}" cy="{y}" r="3" fill="{AMBER}"/>' for x,y in [(880,540),(960,530),(1040,510),(1120,500),(1200,470),(1280,460),(1360,470)]])}
    <line x1="870" y1="540" x2="1370" y2="540" stroke="{LINE}"/>
    {''.join([f'<text x="{x}" y="560" text-anchor="middle" class="m" font-size="10">{l}</text>' for x,l in [(880,"Jun"),(960,"Jul"),(1040,"Ago"),(1120,"Set"),(1200,"Out"),(1280,"Nov"),(1360,"Dez")]])}
    <rect x="880" y="240" width="12" height="3" fill="{GREEN}"/><text x="898" y="245" class="m" font-size="11">T1 Soja</text>
    <rect x="970" y="240" width="12" height="3" fill="{AMBER}"/><text x="988" y="245" class="m" font-size="11">T2 Milho</text>
    {panel(40,620,1360,190,"Como ler (importante)")}
    <text x="70" y="665" class="m" font-size="13">NDVI e NDWI são <tspan fill="{INK}" font-weight="600">sinais de observação</tspan> (variação de vegetação/água). Eles ajudam a priorizar vistoria.</text>
    <text x="70" y="690" class="m" font-size="13">Não indicam causa sozinhos (praga, doença, falha de plantio, seca). Toda conclusão depende de checagem em campo.</text>
    <text x="70" y="730" font-family="{FONT}" font-size="12" fill="#7a6a52">Fonte do exemplo: Sentinel-2 (simulado) · Data de referência: 12/2026 · Nuvens mascaradas</text>
    ''')


def p_solo():
    return shell("Solo e aptidão", "Camadas de solo e relevo para apoiar planejamento (exemplo visual).",
    f'''{panel(40,170,760,640,"Mapa de classes (simulado)")}
    <rect x="60" y="220" width="720" height="560" rx="8" fill="#efe7d6"/>
    <path d="M150,260 L700,255 L740,480 L620,600 L250,610 L130,450 Z" fill="#d8c89a" opacity=".7" stroke="#c2aa70"/>
    <path d="M150,260 L500,258 L420,430 L130,450 Z" fill="#c9b07a" opacity=".7"/>
    <path d="M420,430 L700,255 L740,480 L620,600 Z" fill="#e6d9a8" opacity=".7"/>
    <text x="260" y="360" font-family="{FONT}" font-size="13" fill="#6a5a30">Latossolo (bem drenado)</text>
    <text x="520" y="470" font-family="{FONT}" font-size="13" fill="#6a5a30">Argissolo</text>
    <text x="300" y="560" font-family="{FONT}" font-size="13" fill="#6a5a30">Neossolo (encosta leve)</text>
    {panel(830,170,570,280,"Atributos (simulado)")}
    {table(850,220,530,["Atributo","Valor","Leitura"],[
        ["Textura média","Argilosa","Boa retenção"],
        ["Declividade média","3,2%","Mecanizável"],
        ["pH (amostra)","5,8","Faixa adequada"],
        ["Matéria orgânica","3,1%","Bom nível"],
    ],[180,140,160])}
    {panel(830,480,570,330,"Recomendação de apoio")}
    <text x="860" y="530" class="m" font-size="13">• Priorizar correção pontual conforme análise de solo.</text>
    <text x="860" y="560" class="m" font-size="13">• Manter cobertura em área de maior declividade.</text>
    <text x="860" y="590" class="m" font-size="13">• Confirmar aptidão com amostragem em campo.</text>
    <rect x="860" y="640" width="510" height="56" rx="8" fill="#fffaf0" stroke="#efe4c8"/>
    <text x="880" y="664" font-family="{FONT}" font-size="12" fill="#8a6518">Exemplo visual. Não substitui análise laboratorial de solo</text>
    <text x="880" y="682" font-family="{FONT}" font-size="12" fill="#8a6518">nem recomendação agronômica profissional.</text>
    ''')


def p_relatorios():
    return shell("Relatórios e exportação", "Documentos prontos para compartilhar com equipe e parceiros (exemplo visual).",
    f'''{panel(40,170,860,640,"Relatório da propriedade (prévia)")}
    <text x="70" y="225" class="t" font-size="20" font-weight="600">Fazenda Boa Esperança (Simulado)</text>
    <text x="70" y="250" class="m" font-size="12">Luís Eduardo Magalhães/BA · 124,6 ha · Perímetro 4.680 m · Emissão: 18/12/2026</text>
    <line x1="70" y1="270" x2="860" y2="270" stroke="{LINE}"/>
    <text x="70" y="305" class="t" font-size="14" font-weight="600">Resumo</text>
    <text x="70" y="330" class="m" font-size="13">• 3 talhões produtivos (Soja, Milho, Pastagem) + área de preservação.</text>
    <text x="70" y="355" class="m" font-size="13">• 1 reservatório, 1 curso d'água, 1 nascente mapeados.</text>
    <text x="70" y="380" class="m" font-size="13">• 5 benfeitorias cadastradas; 7 equipamentos na frota.</text>
    <text x="70" y="420" class="t" font-size="14" font-weight="600">Camadas</text>
    {table(70,440,790,["Camada","Qtd./Área","Fonte","Data"],[
        ["Perímetro","124,6 ha","Desenho no mapa","12/2026"],
        ["Talhões","3 (116,1 ha)","Cadastro","12/2026"],
        ["Hidrografia","3 feições","Cadastro/observação","12/2026"],
        ["NDVI (observação)","Série mensal","Sentinel-2 (simulado)","12/2026"],
    ],[180,160,240,160])}
    <text x="70" y="720" font-family="{FONT}" font-size="11" fill="#7a6a52">Relatório de demonstração. Indicadores são apoio à observação, não diagnóstico.</text>
    {panel(930,170,470,300,"Exportar")}
    {''.join([f'<rect x="960" y="{230+i*52}" width="410" height="40" rx="8" fill="{GREEN_SOFT if i==0 else PAPER}" stroke="{LINE}"/><text x="985" y="{256+i*52}" font-family="{FONT}" font-size="13" fill="{INK}">{t}</text><text x="1335" y="{256+i*52}" text-anchor="end" font-family="{MONO}" font-size="11" fill="{MUTED}">{f}</text>' for i,(t,f) in enumerate([("Relatório completo","PDF"),("Dados geográficos","GeoJSON"),("Tabela de áreas","CSV"),("Mapa para impressão","PNG")])])}
    {panel(930,500,470,310,"Compartilhamento")}
    <text x="960" y="545" class="m" font-size="13">• Link de visualização para equipe</text>
    <text x="960" y="575" class="m" font-size="13">• Exportação com origem e data</text>
    <text x="960" y="605" class="m" font-size="13">• Rastreabilidade por usuário</text>
    <text x="960" y="650" class="t" font-size="13" font-weight="600">Uso típico</text>
    <text x="960" y="675" class="m" font-size="12">Enviar para agrônomo, contador, banco</text>
    <text x="960" y="695" class="m" font-size="12">ou parceiro com contexto claro.</text>
    ''')


def p_mobile():
    return shell("Uso em campo (mobile)", "Acesso rápido às informações no celular/tablet (exemplo visual).",
    f'''
    <rect x="520" y="170" width="320" height="660" rx="36" fill="#1b1f1d" stroke="#3a3f3d" stroke-width="3"/>
    <rect x="536" y="200" width="288" height="590" rx="18" fill="#f3f6f3"/>
    <rect x="536" y="200" width="288" height="56" rx="18" fill="{PAPER}"/>
    <text x="680" y="236" text-anchor="middle" font-family="{FONT}" font-size="13" font-weight="600" fill="{INK}">Fazenda Boa Esperança</text>
    <rect x="548" y="268" width="264" height="220" rx="10" fill="#c9dabb" stroke="{LINE}"/>
    <path d="M585,300 L770,295 L790,390 L740,450 L610,458 L565,400 Z" fill="none" stroke="#f4f7f2" stroke-width="2"/>
    <ellipse cx="670" cy="390" rx="18" ry="10" fill="#7fb6d9" opacity=".8"/>
    <text x="680" y="510" text-anchor="middle" font-family="{FONT}" font-size="11" fill="{MUTED}">Mapa (simulado)</text>
    <rect x="548" y="528" width="126" height="64" rx="10" fill="{PAPER}" stroke="{LINE}"/>
    <text x="562" y="550" font-family="{FONT}" font-size="10" fill="{MUTED}">Área</text>
    <text x="562" y="574" font-family="{FONT}" font-size="18" font-weight="600" fill="{INK}">124,6 ha</text>
    <rect x="686" y="528" width="126" height="64" rx="10" fill="{PAPER}" stroke="{LINE}"/>
    <text x="700" y="550" font-family="{FONT}" font-size="10" fill="{MUTED}">Talhões</text>
    <text x="700" y="574" font-family="{FONT}" font-size="18" font-weight="600" fill="{INK}">3</text>
    <rect x="548" y="604" width="264" height="44" rx="10" fill="{GREEN}" />
    <text x="680" y="632" text-anchor="middle" font-family="{FONT}" font-size="13" font-weight="600" fill="#fff">Registrar observação</text>
    <rect x="548" y="660" width="264" height="44" rx="10" fill="{PAPER}" stroke="{LINE}"/>
    <text x="680" y="688" text-anchor="middle" font-family="{FONT}" font-size="13" fill="{INK}">Ver talhões</text>
    <rect x="548" y="748" width="264" height="34" rx="10" fill="{PAPER}" stroke="{LINE}"/>
    <text x="600" y="770" font-family="{FONT}" font-size="10" fill="{GREEN}">Mapa</text>
    <text x="670" y="770" font-family="{FONT}" font-size="10" fill="{MUTED}">Áreas</text>
    <text x="740" y="770" font-family="{FONT}" font-size="10" fill="{MUTED}">Mais</text>
    {panel(80,220,360,260,"No campo")}
    <text x="110" y="270" class="m" font-size="13">• Consultar o mapa no local</text>
    <text x="110" y="300" class="m" font-size="13">• Ver limites e talhões</text>
    <text x="110" y="330" class="m" font-size="13">• Registrar observações</text>
    <text x="110" y="360" class="m" font-size="13">• Checar áreas e medidas</text>
    <text x="110" y="410" class="m" font-size="12" fill="#7a6a52">Exemplo visual de interface mobile.</text>
    {panel(920,220,420,260,"Benefício")}
    <text x="950" y="270" class="m" font-size="13">A mesma informação do escritório</text>
    <text x="950" y="295" class="m" font-size="13">disponível onde a decisão acontece:</text>
    <text x="950" y="320" class="m" font-size="13">na lavoura, no piquete, na sede.</text>
    ''')


def p_dashboard():
    C = 439.8
    segs = [("Soja",48.2,"#6fa86a"),("Milho",39.8,"#d8c86a"),("Pastagem",28.1,"#9bc48a"),("Reserva",8.5,"#7fb6d9")]
    total = sum(v for _,v,_ in segs)
    offset = 0
    donut = f'<circle cx="210" cy="470" r="72" fill="none" stroke="#eef2ee" stroke-width="30"/>'
    legend = ''
    for i,(name,val,color) in enumerate(segs):
        frac = val/total
        dash = C*frac
        gap = C-dash
        donut += f'<circle cx="210" cy="470" r="72" fill="none" stroke="{color}" stroke-width="30" stroke-dasharray="{dash:.1f} {gap:.1f}" stroke-dashoffset="{-offset:.1f}" transform="rotate(-90 210 470)"/>'
        offset += dash
        legend += f'<rect x="320" y="{418+i*30}" width="12" height="12" rx="3" fill="{color}"/><text x="340" y="{429+i*30}" font-family="{FONT}" font-size="12" fill="{INK}">{name}</text><text x="430" y="{429+i*30}" font-family="{MONO}" font-size="11" fill="{MUTED}">{val} ha</text>'
    donut += f'<text x="210" y="464" text-anchor="middle" font-family="{FONT}" font-size="24" font-weight="600" fill="{INK}">124,6</text><text x="210" y="486" text-anchor="middle" font-family="{FONT}" font-size="11" fill="{MUTED}">hectares</text>'

    ndvi_pts = [(760,520),(850,500),(940,458),(1030,432),(1120,412),(1210,402),(1300,412)]
    ndvi_line = " ".join(f"{x},{y}" for x,y in ndvi_pts)
    ndvi_dots = "".join([f'<circle cx="{x}" cy="{y}" r="3.5" fill="{GREEN}"/>' for x,y in ndvi_pts])
    ndvi_labels = ''.join([f'<text x="{x}" y="552" text-anchor="middle" class="m" font-size="10">{l}</text>' for x,l in [(760,"Jun"),(850,"Jul"),(940,"Ago"),(1030,"Set"),(1120,"Out"),(1210,"Nov"),(1300,"Dez")]])

    weather = "".join([
        f'<text x="{x}" y="700" text-anchor="middle" font-family="{FONT}" font-size="10" fill="{MUTED}">{d}</text>'
        f'<circle cx="{x}" cy="725" r="10" fill="{c}" opacity=".25" stroke="{c}"/>'
        f'<text x="{x}" y="752" text-anchor="middle" font-family="{MONO}" font-size="9" fill="{INK}">{t}</text>'
        for x,d,c,t in [(1025,"Qua","#d8a84a","31°"),(1075,"Qui","#6aaed6","29°"),(1125,"Sex","#6aaed6","27°"),(1175,"Sáb","#7fbf8a","30°"),(1225,"Dom","#7fbf8a","32°"),(1275,"Seg","#d8a84a","31°"),(1325,"Ter","#6aaed6","28°")]
    ])

    return shell("Dashboard executivo", "Visão consolidada da fazenda para decisão rápida (exemplo com dados simulados).",
    f"""{card(40,170,210,110,"Área total","124,6 ha","Fazenda Boa Esperança",GREEN)}
    {card(270,170,210,110,"Talhões ativos","3","88,0 ha cultivados",BLUE)}
    {card(500,170,210,110,"Receita (safra)","R$ 980 mil","estimativa simulada",GREEN)}
    {card(730,170,210,110,"Custos (safra)","R$ 612 mil","estimativa simulada",AMBER)}
    {card(960,170,210,110,"Resultado","R$ 368 mil","margem 37,5%",GREEN)}
    {card(1190,170,210,110,"Alertas ativos","2","atenção",RED)}
    {panel(40,310,470,300,"Uso da área")}
    {donut}
    {legend}
    {panel(530,310,430,300,"Uso por área (ha)")}
    {bar_chart(540,350,400,240,["Soja","Milho","Pasto","Reserva"],[48.2,39.8,28.1,8.5],GREEN,60)}
    {panel(980,310,420,300,"Indicadores rápidos")}
    <text x="1010" y="360" class="m" font-size="13">NDVI médio: <tspan fill="{GREEN}" font-weight="600">0,72 (alto)</tspan></text>
    <text x="1010" y="390" class="m" font-size="13">Chuva (7 dias): <tspan fill="{BLUE}" font-weight="600">46 mm</tspan></text>
    <text x="1010" y="420" class="m" font-size="13">Estoque crítico: <tspan fill="{RED}" font-weight="600">1 item</tspan></text>
    <text x="1010" y="450" class="m" font-size="13">Operações no mês: <tspan fill="{INK}" font-weight="600">12</tspan></text>
    <text x="1010" y="480" class="m" font-size="13">Máquinas em uso: <tspan fill="{INK}" font-weight="600">4/7</tspan></text>
    <rect x="1000" y="505" width="380" height="70" rx="8" fill="#fffaf0" stroke="#efe4c8"/>
    <text x="1020" y="530" font-family="{FONT}" font-size="12" fill="#8a6518">Próxima ação sugerida (apoio):</text>
    <text x="1020" y="552" font-family="{FONT}" font-size="13" font-weight="600" fill="#7a5a12">Vistoriar Talhão 2 (queda NDVI)</text>
    <text x="1010" y="595" font-family="{FONT}" font-size="10" fill="#7a6a52">Indicadores simulados para demonstração.</text>
    {panel(40,640,660,210,"Atividades recentes")}
    {table(60,690,620,["Data","Atividade","Área","Status"],[
        ["10/12","Adubação cobertura","T2 Milho",("Em andamento",AMBER)],
        ["05/12","Aplicação defensivo","T1 Soja",("Concluído",GREEN)],
        ["02/12","Plantio","T2 Milho",("Concluído",GREEN)],
    ],[90,210,160,120])}
    {panel(720,640,330,210,"Evolução NDVI médio")}
    <polyline points="{ndvi_line}" fill="none" stroke="{GREEN}" stroke-width="2.5"/>
    {ndvi_dots}
    <line x1="750" y1="530" x2="1360" y2="530" stroke="{LINE}"/>
    {ndvi_labels}
    <text x="750" y="690" class="m" font-size="10">Sinal de observação (não diagnóstico).</text>
    {panel(1070,640,330,210,"Previsão (7 dias)")}
    {weather}
    <text x="1095" y="810" class="m" font-size="10">Exemplo visual — fonte simulada.</text>
    """)

def p_integracao():
    return shell("Integrações e dados", "Conecte o mapa a dados de campo, sensores e sistemas (exemplo visual).",
    f'''{panel(40,170,1360,260,"Fluxo de integração (exemplo)")}
    {''.join([f'<rect x="{x}" y="240" width="200" height="90" rx="10" fill="{PAPER}" stroke="{LINE}"/><text x="{x+100}" y="278" text-anchor="middle" font-family="{FONT}" font-size="14" font-weight="600" fill="{INK}">{t}</text><text x="{x+100}" y="302" text-anchor="middle" font-family="{FONT}" font-size="11" fill="{MUTED}">{s}</text>' for x,(t,s) in [(80,("Campo / App","coleta")), (360,("Sensores/IoT","clima/solo")), (640,("Satélite","NDVI/NDWI")), (920,("AgroDigital Twin","mapa + camadas")), (1200,("Relatórios","decisão"))]])}
    {''.join([f'<line x1="{x}" y1="285" x2="{x+40}" y2="285" stroke="{GREEN}" stroke-width="2"/><polygon points="{x+40},285 {x+32},280 {x+32},290" fill="{GREEN}"/>' for x in [280,560,840,1120]])}
    {panel(40,460,640,340,"Fontes conectáveis")}
    {table(60,510,600,["Fonte","Tipo","Uso"],[
        ["GPS / app de campo","Coleta","Pontos e observações"],
        ["Estação/serviço climático","API","Chuva e temperatura"],
        ["Imagens de satélite","Raster","NDVI/NDWI"],
        ["Planilhas/GeoJSON","Arquivo","Importação de áreas"],
    ],[220,140,200])}
    {panel(710,460,690,340,"O que isso permite")}
    <text x="740" y="520" class="m" font-size="13">• Uma base única para mapa, operação e histórico.</text>
    <text x="740" y="550" class="m" font-size="13">• Menos retrabalho com arquivos soltos.</text>
    <text x="740" y="580" class="m" font-size="13">• Rastreabilidade de origem e data.</text>
    <text x="740" y="610" class="m" font-size="13">• Exportação quando precisar compartilhar.</text>
    <rect x="740" y="660" width="630" height="56" rx="8" fill="{GREEN_SOFT}" stroke="#c9d8d1"/>
    <text x="760" y="686" font-family="{FONT}" font-size="12" fill="{GREEN}">Módulo em evolução. Integrações dependem de disponibilidade e configuração.</text>
    <text x="760" y="704" font-family="{FONT}" font-size="12" fill="{GREEN}">Exemplos visuais, sem conexão real nesta demonstração.</text>
    ''')

PANELS = {
    "mapa3d": p_mapa3d,
    "demarcacao": p_demarcacao,
    "talhoes": p_talhoes,
    "hidrica": p_hidrica,
    "estoque": p_estoque,
    "piquetes": p_piquetes,
    "construcoes": p_construcoes,
    "manejo": p_manejo,
    "planejamento": p_planejamento,
    "financeiro": p_financeiro,
    "maquinas": p_maquinas,
    "clima": p_clima,
    "satelite": p_satelite,
    "solo": p_solo,
    "relatorios": p_relatorios,
    "mobile": p_mobile,
    "dashboard": p_dashboard,
    "integracao": p_integracao,
}

def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, fn in PANELS.items():
        svg = "\n".join(line.rstrip() for line in fn().splitlines()) + "\n"
        (OUTPUT / f"{name}.svg").write_text(svg, encoding="utf-8")
        print("ok", name)

if __name__ == "__main__":
    main()
