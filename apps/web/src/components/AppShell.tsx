import { useEffect, useState, type PropsWithChildren } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { clearToken, getToken } from "@/lib/auth";

export default function AppShell({ children }: PropsWithChildren) {
  const location = useLocation();
  const navigate = useNavigate();
  const [authenticated, setAuthenticated] = useState(Boolean(getToken()));

  useEffect(() => {
    setAuthenticated(Boolean(getToken()));
  }, [location.pathname]);

  const handleLogout = () => {
    clearToken();
    setAuthenticated(false);
    navigate("/login");
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">AgroDigital Twin</div>
        <nav className="nav" aria-label="Principal">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
            Início
          </NavLink>
          {authenticated ? (
            <button className="nav-button" type="button" onClick={handleLogout}>
              Sair
            </button>
          ) : (
            <NavLink to="/login" className={({ isActive }) => (isActive ? "active" : "")}>
              Login
            </NavLink>
          )}
        </nav>
      </header>
      <main className="main-content">{children}</main>
    </div>
  );
}
