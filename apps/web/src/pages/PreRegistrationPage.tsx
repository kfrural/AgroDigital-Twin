import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { z } from "zod";
import { submitProspect } from "@/lib/prospects";

const prospectSchema = z.object({
  name: z
    .string()
    .min(1, "Informe seu nome.")
    .max(120, "O nome não pode passar de 120 caracteres."),
  email: z.string().email("Informe um e-mail válido."),
  phone: z.string().refine(
    (value) => {
      const digits = value.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 13;
    },
    "Informe um telefone com DDD."
  ),
  consent: z.literal(true, {
    errorMap: () => ({ message: "Confirme que concorda em receber contato." })
  })
});

export default function PreRegistrationPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const result = prospectSchema.safeParse({ name, email, phone, consent });
    if (!result.success) {
      setError(
        result.error.issues[0]?.message ??
          "Não foi possível enviar o pré-registro. Tente novamente."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await submitProspect(result.data);
      setSubmitted(true);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Não foi possível enviar o pré-registro. Tente novamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="register-page">
      <div className="register-layout">
        <section className="register-intro">
          <p className="landing-kicker">Antes de entrar</p>
          <h1>Deixe seu contato</h1>
          <p className="landing-lead">
            Mostramos o sistema por dentro e, quando você decidir, avisamos como
            começar. Nada é criado agora: não há conta, senha nem acesso automático.
          </p>
          <p className="login-coordinate mono">Nome · e-mail · WhatsApp</p>
        </section>
        <div className="register-form">
          {submitted ? (
            <div className="stack register-success">
              <h2>Pré-registro enviado.</h2>
              <p className="register-help">
                Guardamos seu contato para retornar sobre o AgroDigital Twin. Nenhuma
                conta foi criada.
              </p>
              <Link className="button primary" to="/cadastro">
                Quero criar minha conta agora
              </Link>
            </div>
          ) : (
            <form className="stack" onSubmit={handleSubmit} noValidate>
              <h2>Dados para contato</h2>
              <p className="register-help">
                Usamos nome, e-mail e WhatsApp apenas para retornar sobre o
                AgroDigital Twin. A confirmação abaixo registra a data desse contato.
              </p>
              <label className="field">
                <span>Nome</span>
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  aria-label="Nome"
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
                  aria-label="E-mail"
                  autoComplete="email"
                  required
                />
              </label>
              <label className="field">
                <span>Telefone / WhatsApp</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  aria-label="Telefone / WhatsApp"
                  autoComplete="tel"
                  required
                />
              </label>
              <label className="field checkbox-field">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  aria-label="Concordo em receber contato sobre o AgroDigital Twin."
                  required
                />
                <span>Concordo em receber contato sobre o AgroDigital Twin.</span>
              </label>
              {error ? (
                <div className="status error" role="alert">
                  {error}
                </div>
              ) : null}
              <button
                className="button primary"
                type="submit"
                disabled={isSubmitting}
              >
                Enviar pré-registro
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
