import { Navigate, Route, Routes, useParams } from "react-router-dom";
import AppShell from "@/app/AppShell";
import PublicShell from "@/app/PublicShell";
import RequireAuth from "@/app/RequireAuth";
import RequireGuest from "@/app/RequireGuest";
import ErrorBoundary from "@/components/ErrorBoundary";
import { useAuth } from "@/hooks/useAuth";
import AccountPage from "@/pages/AccountPage";
import ElementCategoryPage from "@/pages/ElementCategoryPage";
import HelpPage from "@/pages/HelpPage";
import HomePage from "@/pages/HomePage";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import NewPropertyPage from "@/pages/NewPropertyPage";
import NotFoundPage from "@/pages/NotFoundPage";
import PreRegistrationPage from "@/pages/PreRegistrationPage";
import PropertyDetailPage from "@/pages/PropertyDetailPage";
import PropertyElementsIndexPage from "@/pages/PropertyElementsIndexPage";
import PropertyWorkspacePage from "@/pages/PropertyWorkspacePage";
import RegisterPage from "@/pages/RegisterPage";
import RecommendationsPage from "@/pages/RecommendationsPage";
import SpectralObservationPage from "@/pages/SpectralObservationPage";
import SystemPage from "@/pages/SystemPage";

function PropertyViewRedirect({ view }: { view: "painel" | "analise" | "desenho" }) {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/propriedades/${id}?view=${view}`} replace />;
}

function PropertyPathRedirect({ suffix }: { suffix: string }) {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/propriedades/${id}/${suffix}`} replace />;
}

export default function App() {
  const { isAuthenticated } = useAuth();
  const routes = (
    <Routes>
      <Route path="/" element={isAuthenticated ? <HomePage /> : <LandingPage />} />
      <Route path="/inicio" element={<Navigate to="/" replace />} />
      <Route path="/sistema" element={<SystemPage />} />
      <Route path="/ajuda" element={<HelpPage />} />
      <Route path="/como-funciona" element={<Navigate to="/#como-funciona" replace />} />
      <Route path="/dados" element={<Navigate to="/#dados" replace />} />
      <Route path="/dados-e-limites" element={<Navigate to="/#dados" replace />} />

      <Route path="/login" element={<RequireGuest><LoginPage /></RequireGuest>} />
      <Route path="/entrar" element={<Navigate to="/login" replace />} />
      <Route path="/cadastro" element={<RequireGuest><RegisterPage /></RequireGuest>} />
      <Route path="/registrar" element={<Navigate to="/cadastro" replace />} />
      <Route path="/pre-registro" element={<RequireGuest><PreRegistrationPage /></RequireGuest>} />

      <Route path="/propriedades" element={<RequireAuth><HomePage /></RequireAuth>} />
      <Route path="/painel" element={<RequireAuth><Navigate to="/propriedades" replace /></RequireAuth>} />
      <Route path="/dashboard" element={<RequireAuth><Navigate to="/propriedades" replace /></RequireAuth>} />
      <Route path="/conta" element={<RequireAuth><AccountPage /></RequireAuth>} />
      <Route path="/perfil" element={<RequireAuth><Navigate to="/conta" replace /></RequireAuth>} />
      <Route path="/minha-conta" element={<RequireAuth><Navigate to="/conta" replace /></RequireAuth>} />

      <Route path="/propriedades/nova" element={<RequireAuth><NewPropertyPage /></RequireAuth>} />
      <Route path="/propriedades/:id" element={<RequireAuth><PropertyWorkspacePage /></RequireAuth>} />
      <Route path="/propriedades/:id/mapa" element={<RequireAuth><PropertyViewRedirect view="painel" /></RequireAuth>} />
      <Route path="/propriedades/:id/analise" element={<RequireAuth><PropertyViewRedirect view="analise" /></RequireAuth>} />
      <Route path="/propriedades/:id/desenho" element={<RequireAuth><PropertyViewRedirect view="desenho" /></RequireAuth>} />
      <Route path="/propriedades/:id/relatorio" element={<RequireAuth><PropertyViewRedirect view="analise" /></RequireAuth>} />
      <Route path="/propriedades/:id/detalhe" element={<RequireAuth><PropertyDetailPage /></RequireAuth>} />
      <Route path="/propriedades/:id/elementos" element={<RequireAuth><PropertyElementsIndexPage /></RequireAuth>} />
      <Route path="/propriedades/:id/elementos/:categoria" element={<RequireAuth><ElementCategoryPage /></RequireAuth>} />
      <Route path="/propriedades/:id/recomendacoes" element={<RequireAuth><RecommendationsPage /></RequireAuth>} />
      <Route path="/propriedades/:id/observacoes" element={<RequireAuth><PropertyPathRedirect suffix="recomendacoes" /></RequireAuth>} />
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
