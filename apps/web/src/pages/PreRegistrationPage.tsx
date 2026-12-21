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
    "Informe um telefone com DDD (WhatsApp)."
  ),
  consent: z.literal(true, {
    errorMap: () => ({ message: "Confirme que concorda em receber contato." })
  })
});

type FieldErrors = Partial<Record<"name" | "email" | "phone" | "consent", string>>;

export default function PreRegistrationPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const result = prospectSchema.safeParse({ name, email, phone, consent });
    if (!result.success) {
      const next: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      setError("Revise os campos destacados.");
      return;
    }

    setIsSubmitting(true);
    try {
      await submitProspect(result.data);
      setSubmitted(true);
    } catch (caught) {
      if (caught instanceof Error && /conectar/i.test(caught.message)) {
        setError("Não foi possível conectar ao servidor. Confira sua conexão e tente de novo.");
      } else {
        setError(caught instanceof Error ? caught.message : "Não foi possível enviar o pré-registro. Tente novamente.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="register-page">
      <div className="register-layout">
        <section className="register-intro">
          <p className="landing-kicker">Acesso antecipado</p>
          <h1>Deixe seu contato</h1>
          <p className="landing-lead">
            Mostramos o sistema por dentro e, quando você decidir, avisamos como
            começar. Nada é criado agora: não há conta, senha nem acesso automático.
          </p>
          <ul className="preregister-points">
            <li>Usamos seus dados só para retorno sobre o AgroDigital Twin.</li>
            <li>Você pode pedir a remoção do contato quando quiser.</li>
            <li>Sem cobrança e sem compromisso neste pré-registro.</li>
          </ul>
          <p className="login-coordinate mono">Nome · e-mail · WhatsApp</p>
        </section>
        <div className="register-form">
          {submitted ? (
            <div className="stack register-success" role="status">
              <h2>Pré-registro recebido.</h2>
              <p className="register-help">
                Guardamos seu contato para retornar sobre o AgroDigital Twin. Nenhuma conta foi criada.
              </p>
              <div className="hero-actions">
                <Link className="button primary" to="/sistema">Conhecer o sistema</Link>
                <Link className="button secondary" to="/cadastro">Criar conta agora</Link>
              </div>
            </div>
          ) : (
            <form className="stack" onSubmit={handleSubmit} noValidate>
              <h2>Quero acesso antecipado</h2>
              <p className="register-help">
                Preencha para receber contato quando o acesso estiver disponível.
              </p>
              <label className="field">
                <span>Nome</span>
                <input
                  type="text"
                  value={name}
                  onChange={(event) => { setName(event.target.value); setFieldErrors((p) => ({ ...p, name: undefined })); }}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "pre-name-error" : undefined}
                  autoComplete="name"
                  required
                />
              </label>
              {fieldErrors.name ? <p className="field-error" id="pre-name-error">{fieldErrors.name}</p> : null}
              <label className="field">
                <span>E-mail</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => { setEmail(event.target.value); setFieldErrors((p) => ({ ...p, email: undefined })); }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "pre-email-error" : undefined}
                  autoComplete="email"
                  required
                />
              </label>
              {fieldErrors.email ? <p className="field-error" id="pre-email-error">{fieldErrors.email}</p> : null}
              <label className="field">
                <span>Telefone / WhatsApp</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(event) => { setPhone(event.target.value); setFieldErrors((p) => ({ ...p, phone: undefined })); }}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={fieldErrors.phone ? "pre-phone-error" : "pre-phone-hint"}
                  autoComplete="tel"
                  placeholder="(00) 00000-0000"
                  required
                />
              </label>
              <p className="field-hint" id="pre-phone-hint">Com DDD. Usaremos só para contato sobre o acesso.</p>
              {fieldErrors.phone ? <p className="field-error" id="pre-phone-error">{fieldErrors.phone}</p> : null}
              <label className="field checkbox-field">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => { setConsent(event.target.checked); setFieldErrors((p) => ({ ...p, consent: undefined })); }}
                  aria-invalid={Boolean(fieldErrors.consent)}
                  aria-describedby={fieldErrors.consent ? "pre-consent-error" : undefined}
                  required
                />
                <span>Concordo em receber contato sobre o AgroDigital Twin.</span>
              </label>
              {fieldErrors.consent ? <p className="field-error" id="pre-consent-error">{fieldErrors.consent}</p> : null}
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
                {isSubmitting ? "Enviando..." : "Quero acesso antecipado"}
              </button>
              <p className="login-register">
                Já decidiu? <Link to="/cadastro">Criar conta</Link> · <Link to="/sistema">Ver o sistema</Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
