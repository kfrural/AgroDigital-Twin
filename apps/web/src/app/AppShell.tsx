import type { PropsWithChildren } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

const categories = [
  { slug: "casa", label: "Casa" },
  { slug: "quintal", label: "Quintal" },
  { slug: "lavoura", label: "Lavoura" },
  { slug: "curral", label: "Curral" },
  { slug: "pasture-fence", label: "Cercar pasto" },
  { slug: "paddock", label: "Dividir piquete" },
  { slug: "galpao", label: "Galpão" },
  { slug: "water-point", label: "Ponto de água" },
  { slug: "road", label: "Estrada" }
];

export default function AppShell({ children }: PropsWithChildren) {
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const activePropertyId = pathname.match(/^\/propriedades\/([^/]+)/)?.[1] ?? null;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Link to="/" className="brand">
            AgroDigital Twin
          </Link>
        </div>
        <nav className="nav" aria-label="Principal">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
            Propriedades
          </NavLink>
          {categories.map((category) =>
            activePropertyId ? (
              <NavLink
                key={category.slug}
                to={`/propriedades/${activePropertyId}/elementos/${category.slug}`}
                className={({ isActive }) => (isActive ? "active" : "")}
              >
                {category.label}
              </NavLink>
            ) : (
              <span className="nav-disabled" aria-disabled="true" key={category.slug}>
                {category.label}
              </span>
            )
          )}
          {activePropertyId ? (
            <NavLink
              to={`/propriedades/${activePropertyId}?view=mapa`}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              Mapa
            </NavLink>
          ) : (
            <span className="nav-disabled" aria-disabled="true">
              Mapa
            </span>
          )}
          {activePropertyId ? (
            <NavLink
              to={`/propriedades/${activePropertyId}?view=desenho`}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              Desenho
            </NavLink>
          ) : (
            <span className="nav-disabled" aria-disabled="true">
              Desenho
            </span>
          )}
          {activePropertyId ? (
            <NavLink
              to={`/propriedades/${activePropertyId}/recomendacoes`}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              Recomendações
            </NavLink>
          ) : (
            <span className="nav-disabled" aria-disabled="true">
              Recomendações
            </span>
          )}
          <Link to="/login" onClick={logout}>
            Sair
          </Link>
        </nav>
      </aside>
      <main className="main-content">{children}</main>
    </div>
  );
}
