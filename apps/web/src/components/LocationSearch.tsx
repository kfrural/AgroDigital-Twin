import { useEffect, useRef, useState, type FormEvent } from "react";
import { searchLocations, type GeocodeResult } from "@/lib/geocode";

type LocationSearchProps = {
  onSelect: (location: GeocodeResult) => void;
};

type SearchStatus = "idle" | "loading" | "empty" | "error";

const REQUEST_INTERVAL_MS = 1000;
let lastRequestStartedAt = 0;

export default function LocationSearch({ onSelect }: LocationSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [selected, setSelected] = useState<GeocodeResult | null>(null);
  const [cooldown, setCooldown] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const requestTermRef = useRef("");
  const cooldownTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, []);

  const startCooldown = () => {
    const elapsed = Date.now() - lastRequestStartedAt;
    const delay = elapsed < REQUEST_INTERVAL_MS ? REQUEST_INTERVAL_MS - elapsed : REQUEST_INTERVAL_MS;

    if (elapsed >= REQUEST_INTERVAL_MS) {
      lastRequestStartedAt = Date.now();
    }

    setCooldown(true);
    if (cooldownTimerRef.current !== null) {
      window.clearTimeout(cooldownTimerRef.current);
    }
    cooldownTimerRef.current = window.setTimeout(() => setCooldown(false), delay);

    return elapsed >= REQUEST_INTERVAL_MS;
  };

  const runSearch = async (value: string) => {
    const normalizedQuery = value.trim();
    abortRef.current?.abort();
    requestTermRef.current = "";
    setSelected(null);

    if (normalizedQuery.length < 3) {
      setResults([]);
      setStatus("idle");
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    requestTermRef.current = normalizedQuery;
    setStatus("loading");

    try {
      const locations = await searchLocations(normalizedQuery, controller.signal);
      if (controller.signal.aborted || requestTermRef.current !== normalizedQuery) {
        return;
      }
      setResults(locations);
      setStatus(locations.length > 0 ? "idle" : "empty");
    } catch {
      if (controller.signal.aborted || requestTermRef.current !== normalizedQuery) {
        return;
      }
      setResults([]);
      setStatus("error");
    }
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    abortRef.current?.abort();
    requestTermRef.current = "";
    setResults([]);
    setSelected(null);
    setStatus("idle");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (cooldown || status === "loading" || query.trim().length < 3) {
      return;
    }
    if (!startCooldown()) {
      return;
    }
    void runSearch(query);
  };

  const handleSelect = (location: GeocodeResult) => {
    abortRef.current?.abort();
    requestTermRef.current = "";
    setQuery(location.label);
    setResults([]);
    setSelected(location);
    setStatus("idle");
    onSelect(location);
  };

  return (
    <section className="card location-search" aria-labelledby="location-search-title">
      <div>
        <h2 id="location-search-title">Buscar localização</h2>
        <p className="muted">Encontre um lugar para navegar até ele. O resultado não define limites.</p>
      </div>
      <form className="search-form" role="search" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="location-query">Endereço ou município</label>
          <input
            id="location-query"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder="Ex.: Poços de Caldas, MG"
            autoComplete="off"
          />
        </div>
        <button
          className="button primary"
          type="submit"
          disabled={cooldown || status === "loading"}
        >
          Buscar
        </button>
      </form>
      <div className="search-feedback" aria-live="polite">
        {status === "loading" ? <p className="search-status">Buscando...</p> : null}
        {status === "empty" ? (
          <p className="search-status">Nenhuma localização encontrada. Tente outro termo.</p>
        ) : null}
        {status === "error" ? (
          <p className="search-status error" role="alert">
            Não foi possível buscar a localização. Tente novamente.
          </p>
        ) : null}
        {selected ? (
          <p className="search-status">Exibindo {selected.label}. Fonte: {selected.source}.</p>
        ) : null}
        {results.length > 0 ? (
          <ul className="search-results">
            {results.map((location) => (
              <li key={location.id}>
                <button
                  className="search-result"
                  type="button"
                  onClick={() => handleSelect(location)}
                >
                  <span>{location.label}</span>
                  <small className="search-meta">{location.source}</small>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
