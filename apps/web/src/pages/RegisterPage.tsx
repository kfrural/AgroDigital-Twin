import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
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

type FieldErrors = Partial<Record<"name" | "email" | "password", string>>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const result = registerSchema.safeParse({ name, email, password });
    if (!result.success) {
      const next: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      setError(result.error.issues[0]?.message ?? "Não foi possível criar a conta. Tente novamente.");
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
          <p className="landing-kicker">Criar conta</p>
          <h1>Crie sua conta</h1>
          <p className="landing-lead">
            Use seu e-mail para acessar o levantamento da sua propriedade. Depois de criar a
            conta, você entra com esse e-mail e a senha escolhida.
          </p>
        </section>
        <div className="register-form">
          <form className="stack" onSubmit={handleSubmit} noValidate>
            <h2>Dados de acesso</h2>
            <p className="register-help">
              A senha precisa ter pelo menos 8 caracteres.
            </p>
            <label className="field">
              <span>Nome</span>
              <input
                type="text"
                value={name}
                onChange={(event) => { setName(event.target.value); setFieldErrors((p) => ({ ...p, name: undefined })); }}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? "register-name-error" : undefined}
                autoComplete="name"
                required
              />
            </label>
            {fieldErrors.name ? <p className="field-error" id="register-name-error">{fieldErrors.name}</p> : null}
            <label className="field">
              <span>E-mail</span>
              <input
                type="email"
                value={email}
                onChange={(event) => { setEmail(event.target.value); setFieldErrors((p) => ({ ...p, email: undefined })); }}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
                autoComplete="email"
                required
              />
            </label>
            {fieldErrors.email ? <p className="field-error" id="register-email-error">{fieldErrors.email}</p> : null}
            <label className="field">
              <span>Senha</span>
              <input
                type="password"
                value={password}
                onChange={(event) => { setPassword(event.target.value); setFieldErrors((p) => ({ ...p, password: undefined })); }}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby="register-password-help register-password-error"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>
            <p className="field-hint" id="register-password-help">Mínimo de 8 caracteres.</p>
            {fieldErrors.password ? <p className="field-error" id="register-password-error">{fieldErrors.password}</p> : null}
            {error ? (
              <div className="status error" role="alert">
                {error}
              </div>
            ) : null}
            <button className="button primary" type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Criando conta..." : "Criar conta"}
            </button>
            <p className="login-register">
              Já tem conta? <Link to="/login">Entrar</Link>
            </p>
          </form>
        </div>
      </div>
    </main>
  );
}
