import type { PropsWithChildren } from "react";
import { NavLink } from "react-router-dom";

export default function AppShell({ children }: PropsWithChildren) {
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">AgroDigital Twin</div>
        <nav className="nav" aria-label="Principal">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
            Início
          </NavLink>
          <NavLink to="/login" className={({ isActive }) => (isActive ? "active" : "")}>
            Login
          </NavLink>
        </nav>
      </header>
      <main className="main-content">{children}</main>
    </div>
  );
}
