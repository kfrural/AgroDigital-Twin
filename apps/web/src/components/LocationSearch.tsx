import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { searchLocations, type GeocodeResult } from "@/lib/geocode";

type LocationSearchProps = {
  onSelect: (location: GeocodeResult) => void;
};

type SearchStatus = "idle" | "loading" | "empty" | "error";

export default function LocationSearch({ onSelect }: LocationSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const abortRef = useRef<AbortController | null>(null);

  const runSearch = useCallback(async (value: string) => {
    const normalizedQuery = value.trim();
    if (normalizedQuery.length < 3) {
      setResults([]);
      setStatus("idle");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus("loading");

    try {
      const locations = await searchLocations(normalizedQuery, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      setResults(locations);
      setStatus(locations.length > 0 ? "idle" : "empty");
    } catch {
      if (controller.signal.aborted) {
        return;
      }
      setResults([]);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    const normalizedQuery = query.trim();
    if (normalizedQuery.length < 3) {
      setResults([]);
      setStatus("idle");
      return;
    }

    const timer = window.setTimeout(() => {
      void runSearch(normalizedQuery);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, runSearch]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runSearch(query);
  };

  const handleSelect = (location: GeocodeResult) => {
    abortRef.current?.abort();
    setQuery(location.label);
    setResults([]);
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
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ex.: Poços de Caldas, MG"
            autoComplete="off"
          />
        </div>
        <button className="button primary" type="submit" disabled={status === "loading"}>
          Buscar
        </button>
      </form>
      {status === "loading" ? (
        <p className="search-status" role="status">Buscando...</p>
      ) : null}
      {status === "empty" ? (
        <p className="search-status" role="status">Nenhuma localização encontrada.</p>
      ) : null}
      {status === "error" ? (
        <p className="search-status error" role="alert">
          Não foi possível buscar a localização. Tente novamente.
        </p>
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
    </section>
  );
}
