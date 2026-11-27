export type LayerOption = {
  id: string;
  label: string;
  enabled: boolean;
};

type LayerPanelProps = {
  layers: LayerOption[];
  onToggle: (id: string) => void;
};

export default function LayerPanel({ layers, onToggle }: LayerPanelProps) {
  return (
    <section className="card" aria-labelledby="layers-title">
      <h3 id="layers-title">Camadas</h3>
      <div className="stack" style={{ gap: "0.5rem" }}>
        {layers.map((layer) => (
          <label key={layer.id} className="checkbox">
            <input
              type="checkbox"
              checked={layer.enabled}
              onChange={() => onToggle(layer.id)}
            />
            <span>{layer.label}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
