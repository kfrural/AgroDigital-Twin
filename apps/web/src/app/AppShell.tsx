import type { PropsWithChildren } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export default function AppShell({ children }: PropsWithChildren) {
  const { pathname } = useLocation();
  const { isAuthenticated, logout } = useAuth();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link to="/" className="brand">
          AgroDigital Twin
        </Link>
        <nav className="nav" aria-label="Principal">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
            Propriedades
          </NavLink>
          {isAuthenticated ? (
            <Link to="/login" onClick={logout}>
              Sair
            </Link>
          ) : (
            <Link to="/login" className={pathname === "/login" ? "active" : ""}>
              Entrar
            </Link>
          )}
        </nav>
      </aside>
      <main className="main-content">{children}</main>
    </div>
  );
}
