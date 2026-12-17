import { Route, Routes } from "react-router-dom";
import AppShell from "@/app/AppShell";
import PublicShell from "@/app/PublicShell";
import { useAuth } from "@/hooks/useAuth";
import ElementCategoryPage from "@/pages/ElementCategoryPage";
import HomePage from "@/pages/HomePage";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import NewPropertyPage from "@/pages/NewPropertyPage";
import PreRegistrationPage from "@/pages/PreRegistrationPage";
import PropertyDetailPage from "@/pages/PropertyDetailPage";
import PropertyWorkspacePage from "@/pages/PropertyWorkspacePage";
import RegisterPage from "@/pages/RegisterPage";
import RecommendationsPage from "@/pages/RecommendationsPage";

export default function App() {
  const { isAuthenticated } = useAuth();
  const routes = (
    <Routes>
      <Route path="/" element={isAuthenticated ? <HomePage /> : <LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/cadastro" element={<RegisterPage />} />
      <Route path="/pre-registro" element={<PreRegistrationPage />} />
      <Route path="/propriedades" element={<HomePage />} />
      <Route path="/propriedades/nova" element={<NewPropertyPage />} />
      <Route path="/propriedades/:id" element={<PropertyWorkspacePage />} />
      <Route
        path="/propriedades/:id/detalhe"
        element={<PropertyDetailPage />}
      />
      <Route
        path="/propriedades/:id/elementos/:categoria"
        element={<ElementCategoryPage />}
      />
      <Route
        path="/propriedades/:id/recomendacoes"
        element={<RecommendationsPage />}
      />
    </Routes>
  );

  return isAuthenticated ? <AppShell>{routes}</AppShell> : <PublicShell>{routes}</PublicShell>;
}
