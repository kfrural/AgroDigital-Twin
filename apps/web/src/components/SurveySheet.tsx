export default function SurveySheet() {
  return (
    <svg
      className="survey-sheet"
      viewBox="0 0 640 520"
      role="img"
      aria-label="Folha de levantamento com casa, lago, lavoura e curral"
    >
      <title>Folha de levantamento da propriedade</title>
      <rect className="survey-sheet__paper" x="0" y="0" width="640" height="520" rx="4" />
      <g className="survey-sheet__grid">
        <path d="M40 0V520M120 0V520M200 0V520M280 0V520M360 0V520M440 0V520M520 0V520M600 0V520" />
        <path d="M0 40H640M0 120H640M0 200H640M0 280H640M0 360H640M0 440H640" />
      </g>
      <g className="survey-sheet__ticks mono">
        <text x="44" y="28">E 040</text>
        <text x="524" y="28">E 520</text>
        <text x="44" y="500">N 440</text>
      </g>
      <path className="survey-sheet__parcel" d="M88 106 L520 82 L566 406 L126 452 Z" />
      <path className="survey-sheet__contour" d="M146 168 L470 148 L500 340 L188 374 Z" />
      <path className="survey-sheet__contour" d="M206 214 L410 200 L430 302 L236 320 Z" />
      <g className="survey-sheet__element survey-sheet__element--house">
        <rect x="176" y="148" width="66" height="46" rx="2" />
        <path d="M172 148 L209 124 L246 148" />
        <text x="176" y="216">Casa</text>
      </g>
      <g className="survey-sheet__element survey-sheet__element--lake">
        <path d="M390 196 C430 176 476 190 484 222 C492 258 450 278 410 264 C374 252 362 214 390 196 Z" />
        <text x="398" y="292">Lago</text>
      </g>
      <g className="survey-sheet__element survey-sheet__element--crop">
        <rect x="232" y="246" width="128" height="82" rx="2" />
        <path d="M232 272H360M232 298H360M264 246V328M296 246V328M328 246V328" />
        <text x="238" y="348">Lavoura</text>
      </g>
      <g className="survey-sheet__element survey-sheet__element--corral">
        <path d="M404 344 H492 V408 H404 Z M404 376 H492 M448 344 V408" />
        <text x="410" y="432">Curral</text>
      </g>
      <g className="survey-sheet__legend mono">
        <text x="44" y="76">FOLHA 01 · LEVANTAMENTO</text>
        <text x="452" y="492">1:5.000</text>
      </g>
    </svg>
  );
}
