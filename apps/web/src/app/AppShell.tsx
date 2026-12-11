import { useEffect, useState, type PropsWithChildren } from "react";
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

const NAV_KEY = "agrodigital_nav_collapsed";

export default function AppShell({ children }: PropsWithChildren) {
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(NAV_KEY) === "1";
  });

  useEffect(() => {
    window.localStorage.setItem(NAV_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  const activePropertyId = pathname.match(/^\/propriedades\/([^/]+)/)?.[1] ?? null;
  const propertyContext = activePropertyId && activePropertyId !== "nova";

  return (
    <div className={`app-shell${collapsed ? " nav-collapsed" : ""}`}>
      {collapsed ? (
        <button
          type="button"
          className="nav-show-button"
          onClick={() => setCollapsed(false)}
          aria-label="Mostrar menu"
          title="Mostrar menu"
        >
          ☰
        </button>
      ) : null}
      <aside className="sidebar" aria-label="Menu lateral" hidden={collapsed}>
        <div className="sidebar-brand">
          <div className="sidebar-brand__row">
            <Link to="/" className="brand">AgroDigital Twin</Link>
            <button
              type="button"
              className="button ghost sidebar-toggle"
              onClick={() => setCollapsed(true)}
              aria-label="Esconder menu"
              aria-expanded={!collapsed}
              aria-controls="sidebar-nav"
              title="Esconder menu"
            >
              «
            </button>
          </div>
          <p className="sidebar-kicker">Gestão territorial da propriedade rural</p>
        </div>
        <nav id="sidebar-nav" className="nav" aria-label="Principal">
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
            <NavLink to={`/propriedades/${activePropertyId}?view=analise`} className={({ isActive }) => (isActive ? "active" : "")}>
              Análise e relatório
            </NavLink>
          ) : (
            <span className="nav-disabled" aria-disabled="true">Análise e relatório</span>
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
