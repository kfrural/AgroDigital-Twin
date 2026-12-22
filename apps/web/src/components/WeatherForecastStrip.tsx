import { useWeatherForecast } from "@/hooks/useObservability";

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit"
});

export default function WeatherForecastStrip({
  propertyId,
  days = 7
}: {
  propertyId: string | undefined;
  days?: number;
}) {
  const { data, isLoading, error } = useWeatherForecast(propertyId, days);

  return (
    <section className="forecast-strip card" aria-label="Previsão do tempo de apoio">
      <div className="forecast-strip__head">
        <div>
          <p className="eyebrow">Clima · previsão de referência</p>
          <h3>Próximos dias</h3>
        </div>
        <span className="detail-badge">{data?.source ?? "Open-Meteo"}</span>
      </div>
      {isLoading ? (
        <p className="muted">Carregando previsão...</p>
      ) : error || !data ? (
        <p className="muted">Previsão indisponível no momento.</p>
      ) : !data.available ? (
        <p className="muted" role="status">
          {data.reason ?? "Fonte de previsão indisponível."}
        </p>
      ) : (
        <ul className="forecast-strip__days">
          {data.days.map((day) => (
            <li key={day.date} className="forecast-day">
              <span className="forecast-day__date">
                {dateFormatter.format(new Date(`${day.date}T12:00:00Z`))}
              </span>
              <strong>
                {day.temperature_max_c != null
                  ? `${day.temperature_max_c.toFixed(0)}°`
                  : "—"}
                <span className="muted">
                  {" "}
                  /{" "}
                  {day.temperature_min_c != null
                    ? `${day.temperature_min_c.toFixed(0)}°`
                    : "—"}
                </span>
              </strong>
              <span className="muted">
                {day.precipitation_mm != null
                  ? `${day.precipitation_mm.toFixed(1).replace(".", ",")} mm`
                  : "Chuva —"}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="muted forecast-strip__note">
        {data?.disclaimer ??
          "Previsão de apoio ao acompanhamento; não substitui boletins oficiais nem caracteriza risco ou diagnóstico."}
      </p>
    </section>
  );
}
