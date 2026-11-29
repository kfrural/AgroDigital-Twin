import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { clearToken, getToken, TOKEN_CLEARED_EVENT } from "@/lib/auth";

export function useAuth() {
  const { pathname } = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getToken()));

  useEffect(() => {
    setIsAuthenticated(Boolean(getToken()));
  }, [pathname]);

  useEffect(() => {
    const syncAuthentication = () => setIsAuthenticated(Boolean(getToken()));
    window.addEventListener(TOKEN_CLEARED_EVENT, syncAuthentication);
    return () => window.removeEventListener(TOKEN_CLEARED_EVENT, syncAuthentication);
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setIsAuthenticated(false);
  }, []);

  return { isAuthenticated, logout };
}
