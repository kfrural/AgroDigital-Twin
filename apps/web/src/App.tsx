import { Route, Routes } from "react-router-dom";
import AppShell from "@/components/AppShell";
import HomePage from "@/pages/HomePage";
import LoginPage from "@/pages/LoginPage";
import PropertyPage from "@/pages/PropertyPage";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/propriedades/:id" element={<PropertyPage />} />
      </Routes>
    </AppShell>
  );
}
