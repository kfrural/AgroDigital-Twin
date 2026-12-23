type ElementAttributeFieldsProps = {
  category: string;
  attributes: Record<string, unknown>;
  onAttributesChange: (attributes: Record<string, unknown>) => void;
};

const CULTURE_OPTIONS = [
  "soja",
  "milho",
  "cafe",
  "cana-de-acucar",
  "algodao",
  "feijao",
  "trigo",
  "outra"
];

const WATER_TYPE_OPTIONS = [
  "mina",
  "nascente",
  "acude",
  "lago",
  "rio",
  "córrego",
  "poço",
  "bebedouro",
  "outro"
];

const INFRASTRUCTURE_TYPE_OPTIONS = [
  "casa",
  "galpao",
  "curral",
  "cercado",
  "barracao",
  "outro"
];

function attributeLabel(key: string): string {
  const labels: Record<string, string> = {
    culture: "Cultura",
    pasture_type: "Tipo de pasto",
    animal_count: "Quantidade de animais",
    water_type: "Tipo de recurso hídrico",
    infrastructure_type: "Tipo de infraestrutura"
  };
  return labels[key] ?? key;
}

function getAttributeFields(category: string): Array<{ key: string; type: "text" | "number" | "select"; options?: string[] }> {
  switch (category) {
    case "lavoura":
      return [{ key: "culture", type: "select", options: CULTURE_OPTIONS }];
    case "pasture-fence":
    case "paddock":
      return [
        { key: "pasture_type", type: "text" },
        { key: "animal_count", type: "number" }
      ];
    case "water-point":
    case "lago":
    case "rio":
    case "mina":
    case "acude":
      return [{ key: "water_type", type: "select", options: WATER_TYPE_OPTIONS }];
    case "casa":
    case "galpao":
    case "curral":
    case "building":
      return [{ key: "infrastructure_type", type: "select", options: INFRASTRUCTURE_TYPE_OPTIONS }];
    default:
      return [];
  }
}

export default function ElementAttributeFields({
  category,
  attributes,
  onAttributesChange
}: ElementAttributeFieldsProps) {
  const fields = getAttributeFields(category);

  if (fields.length === 0) {
    return null;
  }

  return (
    <fieldset className="attribute-fields stack">
      <legend>Dados do elemento</legend>
      {fields.map((field) => {
        const currentValue = attributes[field.key];
        const isSelect = field.type === "select";
        return (
          <div key={field.key} className="field">
            <label htmlFor={`element-attr-${field.key}`}>{attributeLabel(field.key)}</label>
            {isSelect ? (
              <select
                id={`element-attr-${field.key}`}
                value={typeof currentValue === "string" ? currentValue : ""}
                onChange={(event) =>
                  onAttributesChange({
                    ...attributes,
                    [field.key]: event.target.value
                  })
                }
              >
                <option value="">Selecione</option>
                {field.options?.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : field.type === "number" ? (
              <input
                id={`element-attr-${field.key}`}
                type="number"
                min="0"
                value={typeof currentValue === "number" ? currentValue : ""}
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  onAttributesChange({
                    ...attributes,
                    [field.key]: Number.isNaN(parsed) ? undefined : parsed
                  });
                }}
              />
            ) : (
              <input
                id={`element-attr-${field.key}`}
                type="text"
                value={typeof currentValue === "string" ? currentValue : ""}
                onChange={(event) =>
                  onAttributesChange({
                    ...attributes,
                    [field.key]: event.target.value
                  })
                }
              />
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
