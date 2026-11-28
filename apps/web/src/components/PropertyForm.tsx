import { useState, type FormEvent } from "react";

export type PropertyFormValues = {
  name: string;
  activities: string[];
  geometrySource: string;
  perimeterPoints: number;
};

type PropertyFormProps = {
  initialName?: string;
  initialActivities?: string[];
  initialGeometrySource?: string;
  perimeterPoints: number;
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
  const option = GEOMETRY_SOURCE_OPTIONS.find(
    (candidate) => candidate.value === value?.trim().toLowerCase()
  );
  return option?.value ?? "user_drawing";
}

function normalizeActivityLabel(value: string): string {
  return value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function normalizeActivities(values: string[]): string[] {
  const normalizedValues = values.map(normalizeActivityLabel);
  return ACTIVITY_OPTIONS.filter((option) =>
    normalizedValues.some(
      (value) =>
        value === normalizeActivityLabel(option.value) ||
        value === normalizeActivityLabel(option.label)
    )
  ).map((option) => option.value);
}

export default function PropertyForm({
  initialName = "",
  initialActivities = [],
  initialGeometrySource = "user_drawing",
  perimeterPoints,
  onSubmit
}: PropertyFormProps) {
  const [name, setName] = useState(initialName);
  const [activities, setActivities] = useState<string[]>(() => normalizeActivities(initialActivities));
  const [geometrySource, setGeometrySource] = useState(() =>
    normalizeGeometrySource(initialGeometrySource)
  );

  const toggleActivity = (activity: string) => {
    setActivities((current) =>
      current.includes(activity)
        ? current.filter((item) => item !== activity)
        : [...current, activity]
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit({ name, activities, geometrySource, perimeterPoints });
  };

  return (
    <section className="card" aria-labelledby="property-form-title">
      <h3 id="property-form-title">Cadastro da propriedade</h3>
      <form className="stack" onSubmit={handleSubmit}>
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
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend>Atividades</legend>
          <div className="stack" style={{ gap: "0.4rem" }}>
            {ACTIVITY_OPTIONS.map((activity) => (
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
            {GEOMETRY_SOURCE_OPTIONS.map((option) => (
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
          Salvar propriedade
        </button>
      </form>
    </section>
  );
}
