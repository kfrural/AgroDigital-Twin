import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { login } from "@/lib/auth";

export default function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(username, password);
      navigate("/");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Não foi possível conectar à API."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <div className="login-form">
        <h1>Entrar</h1>
        <p className="muted">Acesse com seu usuário e senha.</p>
        <form className="stack" onSubmit={handleSubmit}>
          <label className="field">
            <span>Usuário</span>
            <input
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              required
            />
          </label>
          <label className="field">
            <span>Senha</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          {error ? (
            <div className="status error" role="alert">
              {error}
            </div>
          ) : null}
          <button className="button primary" type="submit" disabled={isSubmitting}>
            Entrar
          </button>
        </form>
      </div>
    </main>
  );
}
