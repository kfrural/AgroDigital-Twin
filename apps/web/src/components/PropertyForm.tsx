import { useState, type FormEvent } from "react";

export type PropertyFormValues = {
  name: string;
  activities: string[];
  geometry_source: string;
  geometrySource: string;
  municipality: string;
  state: string;
  perimeterPoints: number;
};

type PropertyFormProps = {
  initialName?: string;
  initialActivities?: string[];
  initialGeometrySource?: string;
  initialMunicipality?: string;
  initialState?: string;
  perimeterPoints: number;
  submitLabel?: string;
  onSubmit: (values: PropertyFormValues) => void;
};

const ACTIVITY_OPTIONS = [
  { value: "agricultura", label: "Agricultura" },
  { value: "pecuaria", label: "Pecuária" },
  { value: "mista", label: "Mista" },
  { value: "hortifruti", label: "Hortifruti" }
];

const GEOMETRY_SOURCE_OPTIONS = [
  { value: "user_drawing", label: "Desenho do produtor" },
  { value: "survey", label: "Levantamento técnico" }
];

function normalizeGeometrySource(value: string | undefined): string {
  const trimmedValue = value?.trim();
  if (!trimmedValue) {
    return "user_drawing";
  }
  const option = GEOMETRY_SOURCE_OPTIONS.find(
    (candidate) => candidate.value === trimmedValue.toLowerCase()
  );
  return option?.value ?? trimmedValue;
}

function normalizeActivityLabel(value: string): string {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function matchesActivityOption(value: string, option: { value: string; label: string }): boolean {
  const normalizedValue = normalizeActivityLabel(value);
  return (
    normalizedValue === normalizeActivityLabel(option.value) ||
    normalizedValue === normalizeActivityLabel(option.label)
  );
}

function normalizeActivities(values: string[]): string[] {
  const knownActivities = ACTIVITY_OPTIONS.filter((option) =>
    values.some((value) => matchesActivityOption(value, option))
  ).map((option) => option.value);
  const unknownActivities = values.filter(
    (value) => !ACTIVITY_OPTIONS.some((option) => matchesActivityOption(value, option))
  );
  return [
    ...knownActivities,
    ...unknownActivities.filter(
      (value, index) => unknownActivities.indexOf(value) === index
    )
  ];
}

export default function PropertyForm({
  initialName = "",
  initialActivities = [],
  initialGeometrySource = "user_drawing",
  initialMunicipality = "",
  initialState = "",
  perimeterPoints,
  submitLabel = "Salvar propriedade",
  onSubmit
}: PropertyFormProps) {
  const [name, setName] = useState(initialName);
  const [activities, setActivities] = useState<string[]>(() => normalizeActivities(initialActivities));
  const [geometrySource, setGeometrySource] = useState(() =>
    normalizeGeometrySource(initialGeometrySource)
  );
  const [municipality, setMunicipality] = useState(initialMunicipality);
  const [state, setState] = useState(initialState);

  const activityOptions = [
    ...ACTIVITY_OPTIONS,
    ...activities
      .filter((value) => !ACTIVITY_OPTIONS.some((option) => option.value === value))
      .map((value) => ({ value, label: value }))
  ];
  const geometrySourceOptions = GEOMETRY_SOURCE_OPTIONS.some(
    (option) => option.value === geometrySource
  )
    ? GEOMETRY_SOURCE_OPTIONS
    : [...GEOMETRY_SOURCE_OPTIONS, { value: geometrySource, label: geometrySource }];

  const toggleActivity = (activity: string) => {
    setActivities((current) =>
      current.includes(activity)
        ? current.filter((item) => item !== activity)
        : [...current, activity]
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit({
      name,
      activities,
      geometry_source: geometrySource,
      geometrySource,
      municipality,
      state,
      perimeterPoints
    });
  };

  return (
    <section className="card" aria-labelledby="property-form-title">
      <h3 id="property-form-title">Cadastro da propriedade</h3>
      <form className="stack" onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>Nome</span>
          <input
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nome da propriedade"
            required
          />
        </label>
        <label className="field">
          <span>Município da propriedade</span>
          <input
            value={municipality}
            onChange={(event) => setMunicipality(event.target.value)}
            placeholder="Santa Bárbara"
          />
        </label>
        <label className="field">
          <span>Estado da propriedade</span>
          <input
            value={state}
            maxLength={2}
            onChange={(event) => setState(event.target.value.toUpperCase())}
            placeholder="MG"
          />
        </label>
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>Atividades</legend>
          <div className="stack" style={{ gap: "0.4rem" }}>
            {activityOptions.map((activity) => (
              <label key={activity.value} className="checkbox">
                <input
                  type="checkbox"
                  checked={activities.includes(activity.value)}
                  onChange={() => toggleActivity(activity.value)}
                />
                <span>{activity.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field">
          <span>Origem da geometria</span>
          <select
            value={geometrySource}
            onChange={(event) => setGeometrySource(event.target.value)}
          >
            {geometrySourceOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span>Perímetro desenhado</span>
          <div className="status">
            {perimeterPoints > 0
              ? `${perimeterPoints} vértices definidos no mapa`
              : "Desenhe o perímetro clicando no mapa"}
          </div>
        </div>
        <button className="button primary" type="submit">
          {submitLabel}
        </button>
      </form>
    </section>
  );
}
