import { Route, Routes } from "react-router-dom";
import AppShell from "@/app/AppShell";
import PublicShell from "@/app/PublicShell";
import RequireAuth from "@/app/RequireAuth";
import ErrorBoundary from "@/components/ErrorBoundary";
import { useAuth } from "@/hooks/useAuth";
import ElementCategoryPage from "@/pages/ElementCategoryPage";
import HomePage from "@/pages/HomePage";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import NewPropertyPage from "@/pages/NewPropertyPage";
import NotFoundPage from "@/pages/NotFoundPage";
import PreRegistrationPage from "@/pages/PreRegistrationPage";
import PropertyDetailPage from "@/pages/PropertyDetailPage";
import PropertyWorkspacePage from "@/pages/PropertyWorkspacePage";
import RegisterPage from "@/pages/RegisterPage";
import RecommendationsPage from "@/pages/RecommendationsPage";
import SpectralObservationPage from "@/pages/SpectralObservationPage";
import SystemPage from "@/pages/SystemPage";

export default function App() {
  const { isAuthenticated } = useAuth();
  const routes = (
    <Routes>
      <Route path="/" element={isAuthenticated ? <HomePage /> : <LandingPage />} />
      <Route path="/sistema" element={<SystemPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/cadastro" element={<RegisterPage />} />
      <Route path="/pre-registro" element={<PreRegistrationPage />} />
      <Route path="/propriedades" element={<RequireAuth><HomePage /></RequireAuth>} />
      <Route path="/propriedades/nova" element={<RequireAuth><NewPropertyPage /></RequireAuth>} />
      <Route path="/propriedades/:id" element={<RequireAuth><PropertyWorkspacePage /></RequireAuth>} />
      <Route path="/propriedades/:id/detalhe" element={<RequireAuth><PropertyDetailPage /></RequireAuth>} />
      <Route path="/propriedades/:id/elementos/:categoria" element={<RequireAuth><ElementCategoryPage /></RequireAuth>} />
      <Route path="/propriedades/:id/recomendacoes" element={<RequireAuth><RecommendationsPage /></RequireAuth>} />
      <Route path="/propriedades/:id/observacao" element={<RequireAuth><SpectralObservationPage /></RequireAuth>} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );

  return isAuthenticated ? (
    <AppShell>
      <ErrorBoundary>{routes}</ErrorBoundary>
    </AppShell>
  ) : (
    <PublicShell>
      <ErrorBoundary>{routes}</ErrorBoundary>
    </PublicShell>
  );
}
