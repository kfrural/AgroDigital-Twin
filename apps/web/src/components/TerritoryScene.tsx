export default function TerritoryScene() {
  return (
    <svg
      className="territory-scene"
      viewBox="0 0 860 560"
      role="img"
      aria-label="Representação de mapa e modelo tridimensional de uma propriedade rural"
    >
      <defs>
        <linearGradient id="sat" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7a8a6a" />
          <stop offset="45%" stopColor="#8ea07a" />
          <stop offset="100%" stopColor="#6f8264" />
        </linearGradient>
        <linearGradient id="water" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#7fb7d6" />
          <stop offset="100%" stopColor="#4f8fb3" />
        </linearGradient>
        <pattern id="field" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
          <line x1="0" y1="0" x2="0" y2="10" stroke="#8f7a4d" strokeWidth="1" opacity="0.35" />
        </pattern>
        <pattern id="contours" width="120" height="120" patternUnits="userSpaceOnUse">
          <path d="M0 90 C 30 70, 60 110, 120 80 M0 50 C 35 35, 70 70, 120 45" fill="none" stroke="#dbe6d8" strokeWidth="1" opacity="0.35"/>
        </pattern>
        <filter id="softShadow" x="-5%" y="-5%" width="115%" height="130%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#1a241d" floodOpacity="0.12" />
        </filter>
      </defs>

      <rect x="0" y="0" width="860" height="560" fill="#eef2ec" />

      <g transform="translate(28 28)">
        <rect x="0" y="0" width="470" height="330" rx="2" fill="url(#sat)" stroke="#9aaa96" />
        <rect x="0" y="0" width="470" height="330" rx="2" fill="url(#contours)" />
        <path d="M285 40 C330 35 390 60 410 105 C430 150 410 205 360 235 C315 262 250 255 215 225 C175 190 165 135 190 90 C210 52 245 42 285 40 Z" fill="url(#water)" opacity="0.88" />
        <path d="M70 70 L395 55 L430 255 L120 290 Z" fill="rgba(31,92,69,0.08)" stroke="#f3f7f1" strokeWidth="3" />
        <path d="M70 70 L395 55 L430 255 L120 290 Z" fill="none" stroke="#1f5c45" strokeWidth="2.5" strokeDasharray="6 4" />
        <path d="M130 150 L300 140 L315 235 L145 250 Z" fill="url(#field)" stroke="#d7c49a" strokeWidth="1.5" />
        <path d="M305 165 L390 160 L405 230 L315 238 Z" fill="rgba(143,176,111,0.28)" stroke="#dfead6" strokeWidth="1.5" />
        <path d="M92 228 L180 220 L188 272 L100 282 Z" fill="none" stroke="#f0e7d6" strokeWidth="1.5" />
        <path d="M92 248 H188 M136 220 V282" stroke="#f0e7d6" strokeWidth="1" />
        <rect x="112" y="98" width="34" height="24" fill="#efe7d8" stroke="#7b6a58" strokeWidth="1" />
        <path d="M108 98 L129 82 L150 98" fill="none" stroke="#7b6a58" strokeWidth="1" />
        <circle cx="360" cy="198" r="4" fill="#2f6f91" />
        <circle cx="392" cy="214" r="4" fill="#2f6f91" />
        <g fill="#f5f8f3" fontFamily="IBM Plex Sans, sans-serif" fontSize="11">
          <text x="112" y="138">sede</text>
          <text x="185" y="196">lavoura</text>
          <text x="320" y="188">pastagem</text>
          <text x="108" y="300">curral</text>
          <text x="332" y="86">açude</text>
        </g>
        <g fill="#eef4ef">
          <circle cx="70" cy="70" r="4" fill="#1f5c45" stroke="#fff" strokeWidth="1.5"/>
          <circle cx="395" cy="55" r="4" fill="#1f5c45" stroke="#fff" strokeWidth="1.5"/>
          <circle cx="430" cy="255" r="4" fill="#1f5c45" stroke="#fff" strokeWidth="1.5"/>
          <circle cx="120" cy="290" r="4" fill="#1f5c45" stroke="#fff" strokeWidth="1.5"/>
        </g>
        <rect x="14" y="14" width="132" height="58" rx="2" fill="rgba(251,252,250,0.92)" stroke="#d2ddd6" />
        <text x="24" y="34" fontFamily="IBM Plex Sans, sans-serif" fontSize="10" fill="#52635a">BASE DO MAPA</text>
        <text x="24" y="52" fontFamily="IBM Plex Sans, sans-serif" fontSize="13" fill="#17231d">Imagem + desenho</text>
        <text x="24" y="66" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="#52635a">SRID 4326</text>
        <rect x="332" y="286" width="124" height="30" rx="2" fill="rgba(251,252,250,0.9)" stroke="#d2ddd6" />
        <text x="344" y="305" fontFamily="IBM Plex Mono, monospace" fontSize="11" fill="#42544c">127,3 ha · 4.890 m</text>
      </g>

      <g transform="translate(520 70)" filter="url(#softShadow)">
        <rect x="0" y="0" width="312" height="288" rx="2" fill="#fbfcfa" stroke="#ccd8d1" />
        <text x="20" y="28" fontFamily="IBM Plex Sans, sans-serif" fontSize="10" fill="#52635a" letterSpacing="1.2">LEITURA DO TERRENO</text>
        <text x="20" y="50" fontFamily="Source Serif 4, Georgia, serif" fontSize="20" fill="#18241e">Representação 3D</text>
        <g transform="translate(38 88)">
          <path d="M120 0 L240 52 L120 120 L0 52 Z" fill="#9db18a" stroke="#7f9473" />
          <path d="M120 18 L210 58 L120 108 L30 58 Z" fill="#b3a06d" stroke="#9a875a" opacity="0.9" />
          <path d="M120 38 L182 66 L120 96 L58 66 Z" fill="#8ea978" stroke="#7c9468" />
          <path d="M0 52 L120 120 L120 152 L0 84 Z" fill="#7f8f73" stroke="#708065" />
          <path d="M120 120 L240 52 L240 84 L120 152 Z" fill="#6f8264" stroke="#627456" />
          <path d="M150 64 C168 62 188 72 194 88 C200 104 188 118 168 122 C148 126 132 116 130 100 C128 84 136 68 150 64 Z" fill="url(#water)" stroke="#6ea8c7" />
          <path d="M52 72 L102 50 L126 62 L76 86 Z" fill="#d9cda4" stroke="#c4b482" />
          <path d="M126 62 L166 82 L116 106 L76 86 Z" fill="#aebf8d" stroke="#93a874" />
          <path d="M74 102 L112 122 L112 136 L74 116 Z" fill="#efe6d5" stroke="#8a7a68" />
          <path d="M74 102 L92 94 L130 114 L112 122 Z" fill="#d8cabb" stroke="#8a7a68" />
          <path d="M18 70 L40 60 L62 72 L40 82 Z" fill="none" stroke="#f0eadf" />
          <path d="M40 60 L40 82 M18 70 L62 72" fill="none" stroke="#f0eadf" />
          <path d="M150 20 L150 0 M146 4 L150 0 L154 4" stroke="#52635a" fill="none" />
          <text x="158" y="8" fontFamily="IBM Plex Sans, sans-serif" fontSize="10" fill="#52635a">N</text>
        </g>
        <g fontFamily="IBM Plex Sans, sans-serif" fontSize="11" fill="#4f6158">
          <circle cx="24" cy="248" r="4" fill="#8ea978" /><text x="34" y="252">relevo / uso</text>
          <circle cx="118" cy="248" r="4" fill="#6ea8c7" /><text x="128" y="252">água</text>
          <circle cx="176" cy="248" r="4" fill="#d9cda4" /><text x="186" y="252">lavoura</text>
          <circle cx="248" cy="248" r="4" fill="#efe6d5" stroke="#8a7a68" /><text x="258" y="252">sede</text>
        </g>
      </g>

      <g transform="translate(28 382)">
        <rect x="0" y="0" width="804" height="150" rx="2" fill="#fbfcfa" stroke="#ccd8d1" />
        <text x="22" y="30" fontFamily="IBM Plex Sans, sans-serif" fontSize="10" fill="#52635a" letterSpacing="1.2">O QUE O SISTEMA REÚNE</text>
        <g fontFamily="IBM Plex Sans, sans-serif">
          <g transform="translate(22 54)">
            <rect width="176" height="72" rx="2" fill="#f4f7f3" stroke="#d7e2da" />
            <text x="14" y="24" fontSize="13" fontWeight="600" fill="#1a2a23">Cadastro</text>
            <text x="14" y="44" fontSize="11" fill="#5a6a62">perímetro, área, município,</text>
            <text x="14" y="60" fontSize="11" fill="#5a6a62">módulo fiscal e responsável</text>
          </g>
          <g transform="translate(216 54)">
            <rect width="176" height="72" rx="2" fill="#f4f7f3" stroke="#d7e2da" />
            <text x="14" y="24" fontSize="13" fontWeight="600" fill="#1a2a23">Camadas</text>
            <text x="14" y="44" fontSize="11" fill="#5a6a62">relevo, água, vegetação,</text>
            <text x="14" y="60" fontSize="11" fill="#5a6a62">lavouras, cercas e construções</text>
          </g>
          <g transform="translate(410 54)">
            <rect width="176" height="72" rx="2" fill="#f4f7f3" stroke="#d7e2da" />
            <text x="14" y="24" fontSize="13" fontWeight="600" fill="#1a2a23">Análise</text>
            <text x="14" y="44" fontSize="11" fill="#5a6a62">NDVI, NDWI, clima e alertas</text>
            <text x="14" y="60" fontSize="11" fill="#5a6a62">com data e origem</text>
          </g>
          <g transform="translate(604 54)">
            <rect width="178" height="72" rx="2" fill="#f4f7f3" stroke="#d7e2da" />
            <text x="14" y="24" fontSize="13" fontWeight="600" fill="#1a2a23">Uso técnico</text>
            <text x="14" y="44" fontSize="11" fill="#5a6a62">exportação GeoJSON, desenho</text>
            <text x="14" y="60" fontSize="11" fill="#5a6a62">e base para campo/projeto</text>
          </g>
        </g>
      </g>
    </svg>
  );
}
