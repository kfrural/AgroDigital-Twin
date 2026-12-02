import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { register } from "@/lib/auth";

const registerSchema = z.object({
  name: z
    .string()
    .min(1, "Informe seu nome.")
    .max(120, "O nome não pode passar de 120 caracteres."),
  email: z.string().email("Informe um e-mail válido."),
  password: z
    .string()
    .min(8, "A senha precisa ter pelo menos 8 caracteres.")
    .max(128, "A senha não pode passar de 128 caracteres.")
});

export default function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const result = registerSchema.safeParse({ name, email, password });
    if (!result.success) {
      setError(
        result.error.issues[0]?.message ??
          "Não foi possível criar a conta. Tente novamente."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await register(result.data);
      navigate("/login?registered=1");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Não foi possível criar a conta. Tente novamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="register-page">
      <div className="register-layout">
        <section className="register-intro">
          <p className="landing-kicker">Comece pelo desenho da propriedade</p>
          <h1>Criar sua conta</h1>
          <p className="landing-lead">
            Guarde o perímetro, os elementos internos e as observações em uma
            folha privada de acompanhamento.
          </p>
          <p className="login-coordinate mono">SRID 4326 · áreas em hectares</p>
        </section>
        <div className="register-form">
          <form className="stack" onSubmit={handleSubmit} noValidate>
            <h2>Dados da conta</h2>
            <p className="register-help">
              Usamos nome, e-mail e senha para criar sua conta e acessar suas
              propriedades, que ficam privadas por padrão.
            </p>
            <label className="field">
              <span>Nome</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                required
              />
            </label>
            <label className="field">
              <span>E-mail</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </label>
            <label className="field">
              <span>Senha</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                required
              />
            </label>
            {error ? (
              <div className="status error" role="alert">
                {error}
              </div>
            ) : null}
            <button className="button primary" type="submit" aria-label="Criar conta" disabled={isSubmitting}>
              Criar conta
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
