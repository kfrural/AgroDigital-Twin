import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { clearToken, getToken } from "@/lib/auth";

export function useAuth() {
  const { pathname } = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getToken()));

  useEffect(() => {
    setIsAuthenticated(Boolean(getToken()));
  }, [pathname]);

  const logout = useCallback(() => {
    clearToken();
    setIsAuthenticated(false);
  }, []);

  return { isAuthenticated, logout };
}
