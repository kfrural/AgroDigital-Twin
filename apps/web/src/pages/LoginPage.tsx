import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { login } from "@/lib/auth";

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(email, password);
      navigate("/");
    } catch {
      setError("Não foi possível entrar. Verifique e-mail e senha.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="card" style={{ maxWidth: 480, margin: "0 auto" }}>
      <h1>Login</h1>
      <p className="muted">Acesse sua conta para gerenciar propriedades.</p>
      <form className="stack" onSubmit={handleSubmit}>
        <label className="field">
          <span>E-mail</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label className="field">
          <span>Senha</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        {error ? <div className="status error" role="alert">{error}</div> : null}
        <button className="button primary" type="submit" disabled={isSubmitting}>
          Entrar
        </button>
      </form>
    </section>
  );
}
