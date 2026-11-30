export default function SurveySheet() {
  return (
    <svg
      className="survey-sheet"
      viewBox="0 0 720 560"
      role="img"
      aria-label="Folha de levantamento com casa, lago, lavoura e curral"
    >
      <title>Folha de levantamento da propriedade</title>
      <rect className="survey-sheet__paper" x="0" y="0" width="720" height="560" rx="4" />
      <g className="survey-sheet__grid">
        <path d="M40 0V560M120 0V560M200 0V560M280 0V560M360 0V560M440 0V560M520 0V560M600 0V560M680 0V560" />
        <path d="M0 40H720M0 120H720M0 200H720M0 280H720M0 360H720M0 440H720M0 520H720" />
      </g>
      <g className="survey-sheet__ticks mono">
        <text x="44" y="28">E 040</text>
        <text x="600" y="28">E 600</text>
        <text x="44" y="540">N 480</text>
      </g>
      <path className="survey-sheet__parcel" d="M96 112 L580 88 L624 438 L136 476 Z" />
      <g className="survey-sheet__vertices">
        <circle cx="96" cy="112" r="5" />
        <circle cx="580" cy="88" r="5" />
        <circle cx="624" cy="438" r="5" />
        <circle cx="136" cy="476" r="5" />
      </g>
      <g className="survey-sheet__contours">
        <path className="survey-sheet__contour" d="M152 178 L520 154 L552 370 L196 404 Z" />
        <path className="survey-sheet__contour" d="M216 226 L450 208 L474 330 L244 350 Z" />
        <path className="survey-sheet__contour" d="M268 260 L416 248 L430 308 L286 320 Z" />
        <path className="survey-sheet__contour" d="M324 284 L392 278 L400 302 L332 310 Z" />
      </g>
      <g className="survey-sheet__element survey-sheet__element--house">
        <rect x="176" y="158" width="72" height="50" rx="2" />
        <path d="M172 158 L212 132 L252 158" />
        <text x="176" y="230">Casa</text>
      </g>
      <g className="survey-sheet__element survey-sheet__element--lake">
        <path d="M430 212 C474 190 526 206 534 242 C542 282 496 304 452 288 C412 274 398 230 430 212 Z" />
        <text x="438" y="318">Lago</text>
      </g>
      <g className="survey-sheet__element survey-sheet__element--crop">
        <rect x="246" y="266" width="138" height="90" rx="2" />
        <path d="M246 296H384M246 326H384M282 266V356M318 266V356M354 266V356" />
        <text x="252" y="376">Lavoura</text>
      </g>
      <g className="survey-sheet__element survey-sheet__element--corral">
        <path d="M448 370 H548 V444 H448 Z M448 406 H548 M498 370 V444" />
        <text x="454" y="470">Curral</text>
      </g>
      <g className="survey-sheet__legend mono">
        <text x="44" y="76">FOLHA 01 · LEVANTAMENTO</text>
        <text x="604" y="534">1:5.000</text>
      </g>
    </svg>
  );
}
