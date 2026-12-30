import { useEffect, useState, type PropsWithChildren } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Toaster } from "react-hot-toast";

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
const THEME_KEY = "agrodigital_theme";

export default function AppShell({ children }: PropsWithChildren) {
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      window.localStorage.getItem(NAV_KEY) === "1" ||
      (typeof window.matchMedia === "function" &&
        window.matchMedia("(max-width: 900px)").matches)
    );
  });
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") return "light";
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    window.localStorage.setItem(NAV_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const activePropertyId = pathname.match(/^\/propriedades\/([^/]+)/)?.[1] ?? null;
  const propertyContext = activePropertyId && activePropertyId !== "nova";

  const themeButton = (
    <button
      type="button"
      className="button ghost theme-toggle"
      onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
      aria-label={theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"}
      aria-pressed={theme === "dark"}
    >
      {theme === "dark" ? "Tema claro" : "Tema escuro"}
    </button>
  );

  return (
    <div className={`app-shell${collapsed ? " nav-collapsed" : ""}`}>
      {collapsed ? (
        <div className="app-shell__collapsed-bar">
          <Link to="/" className="brand app-shell__collapsed-brand">AgroDigital Twin</Link>
          <div className="app-shell__collapsed-actions">
            {themeButton}
            <button
              type="button"
              className="nav-show-button"
              onClick={() => setCollapsed(false)}
              aria-label="Mostrar menu"
              aria-expanded={false}
              aria-controls="sidebar-nav"
              title="Mostrar menu"
            >
              ☰
            </button>
          </div>
        </div>
      ) : null}
      <aside className="sidebar" id="sidebar-nav" aria-label="Menu lateral" hidden={collapsed}>
        <div className="sidebar-brand">
          <div className="sidebar-brand__row">
            <Link to="/" className="brand">AgroDigital Twin</Link>
            <div className="sidebar-brand__actions">
              {themeButton}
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
      <Toaster position="bottom-right" toastOptions={{ duration: 4000 }} />
    </div>
  );
}
