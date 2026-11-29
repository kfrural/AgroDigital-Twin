import { Route, Routes } from "react-router-dom";
import AppShell from "@/app/AppShell";
import PublicShell from "@/app/PublicShell";
import { useAuth } from "@/hooks/useAuth";
import HomePage from "@/pages/HomePage";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import PropertyPage from "@/pages/PropertyPage";

export default function App() {
  const { isAuthenticated } = useAuth();
  const routes = (
    <Routes>
      <Route path="/" element={isAuthenticated ? <HomePage /> : <LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/propriedades/:id" element={<PropertyPage />} />
    </Routes>
  );

  return isAuthenticated ? <AppShell>{routes}</AppShell> : <PublicShell>{routes}</PublicShell>;
}
