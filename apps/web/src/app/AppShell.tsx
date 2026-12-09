import type { PropsWithChildren } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

const categories = [
  { slug: "lavoura", label: "Lavouras" },
  { slug: "paddock", label: "Piquetes" },
  { slug: "pasture-fence", label: "Cercas" },
  { slug: "water-point", label: "Água" },
  { slug: "casa", label: "Casa" },
  { slug: "galpao", label: "Galpão" },
  { slug: "curral", label: "Curral" },
  { slug: "road", label: "Estradas" },
  { slug: "quintal", label: "Quintal" }
];

export default function AppShell({ children }: PropsWithChildren) {
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const activePropertyId = pathname.match(/^\/propriedades\/([^/]+)/)?.[1] ?? null;
  const propertyContext = activePropertyId && activePropertyId !== "nova";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Link to="/" className="brand">AgroDigital Twin</Link>
          <p className="sidebar-kicker">Gestão territorial da propriedade rural</p>
        </div>
        <nav className="nav" aria-label="Principal">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
            Propriedades
          </NavLink>
          <NavLink to="/propriedades/nova" className={({ isActive }) => (isActive ? "active" : "")}>
            Nova propriedade
          </NavLink>

          <p className="nav-section">Propriedade ativa</p>
          {propertyContext ? (
            <NavLink to={`/propriedades/${activePropertyId}?view=mapa`} className={({ isActive }) => (isActive ? "active" : "")}>
              Mapa e desenho
            </NavLink>
          ) : (
            <span className="nav-disabled" aria-disabled="true">Mapa e desenho</span>
          )}
          {propertyContext ? (
            <NavLink to={`/propriedades/${activePropertyId}/detalhe`} className={({ isActive }) => (isActive ? "active" : "")}>
              Dados da propriedade
            </NavLink>
          ) : (
            <span className="nav-disabled" aria-disabled="true">Dados da propriedade</span>
          )}
          {propertyContext ? (
            <NavLink to={`/propriedades/${activePropertyId}/recomendacoes`} className={({ isActive }) => (isActive ? "active" : "")}>
              Observações
            </NavLink>
          ) : (
            <span className="nav-disabled" aria-disabled="true">Observações</span>
          )}

          <p className="nav-section">Áreas e elementos</p>
          {categories.map((category) =>
            propertyContext ? (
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
        </nav>
        <div className="sidebar-footer">
          <Link to="/login" onClick={logout} className="nav-logout">Sair</Link>
        </div>
      </aside>
      <main className="main-content">{children}</main>
    </div>
  );
}
