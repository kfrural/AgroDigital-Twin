import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { login } from "@/lib/auth";

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const wasRegistered = searchParams.get("registered") === "1";
  const next = searchParams.get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim()) nextErrors.email = "Informe seu e-mail.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = "Informe um e-mail válido.";
    if (!password) nextErrors.password = "Informe sua senha.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      await login(email.trim(), password);
      const destination = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
      navigate(destination);
    } catch (caught) {
      if (caught instanceof Error && caught.message === "Credenciais inválidas.") {
        setError("E-mail ou senha incorretos. Confira os dados e tente de novo.");
      } else if (caught instanceof Error && caught.message === "Não foi possível conectar à API.") {
        setError("Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.");
      } else {
        setError(caught instanceof Error ? caught.message : "Não foi possível entrar. Tente novamente.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <div className="login-layout">
        <section className="login-intro">
          <p className="landing-kicker">Acesso ao levantamento</p>
          <h1>Acessar o levantamento</h1>
          <p className="landing-lead">
            Abra o mapa da sua propriedade, revise os elementos registrados e
            acompanhe as observações da área.
          </p>
          <p className="login-coordinate mono">SRID 4326 · áreas em hectares</p>
        </section>
        <div className="login-form">
          {wasRegistered ? (
            <div className="status success" role="status">
              Conta criada. Entre com seu e-mail e senha.
            </div>
          ) : null}
          <form className="stack" onSubmit={handleSubmit} noValidate>
            <h2>Entrar</h2>
            <label className="field">
              <span>E-mail</span>
              <input
                type="email"
                value={email}
                onChange={(event) => { setEmail(event.target.value); setFieldErrors((p) => ({ ...p, email: undefined })); }}
                autoComplete="email"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
                required
              />
            </label>
            {fieldErrors.email ? <p className="field-error" id="login-email-error">{fieldErrors.email}</p> : null}
            <label className="field">
              <span>Senha</span>
              <input
                type="password"
                value={password}
                onChange={(event) => { setPassword(event.target.value); setFieldErrors((p) => ({ ...p, password: undefined })); }}
                autoComplete="current-password"
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
                required
              />
            </label>
            {fieldErrors.password ? <p className="field-error" id="login-password-error">{fieldErrors.password}</p> : null}
            {error ? (
              <div className="status error" role="alert">
                {error}
              </div>
            ) : null}
            <button className="button primary" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Entrando..." : "Entrar"}
            </button>
            <p className="login-register">
              Não tem conta? <Link to="/cadastro">Criar conta</Link>
            </p>
            <p className="login-register">
              Quer só conhecer? <Link to="/pre-registro">Deixar meu contato</Link>
            </p>
          </form>
        </div>
      </div>
    </main>
  );
}
