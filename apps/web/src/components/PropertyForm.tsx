import { useState, type FormEvent } from "react";

type PropertyFormValues = {
  name: string;
  activities: string[];
  perimeterPoints: number;
};

type PropertyFormProps = {
  initialName?: string;
  initialActivities?: string[];
  perimeterPoints: number;
  onSubmit: (values: PropertyFormValues) => void;
};

const ACTIVITY_OPTIONS = ["Agricultura", "Pecuária", "Mista", "Hortifruti"];

export default function PropertyForm({
  initialName = "",
  initialActivities = [],
  perimeterPoints,
  onSubmit
}: PropertyFormProps) {
  const [name, setName] = useState(initialName);
  const [activities, setActivities] = useState<string[]>(initialActivities);

  const toggleActivity = (activity: string) => {
    setActivities((current) =>
      current.includes(activity)
        ? current.filter((item) => item !== activity)
        : [...current, activity]
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit({ name, activities, perimeterPoints });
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
              <label key={activity} className="checkbox">
                <input
                  type="checkbox"
                  checked={activities.includes(activity)}
                  onChange={() => toggleActivity(activity)}
                />
                <span>{activity}</span>
              </label>
            ))}
          </div>
        </fieldset>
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
