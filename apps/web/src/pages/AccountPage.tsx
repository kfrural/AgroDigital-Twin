import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { apiGet, ApiError } from "@/lib/api";

type CurrentUser = {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  created_at: string;
};

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("pt-BR");
}

export default function AccountPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { data: user, isLoading, error } = useQuery<CurrentUser>({
    queryKey: ["current-user"],
    queryFn: async () => apiGet<CurrentUser>("/auth/me")
  });

  if (isLoading) {
    return <div className="status">Carregando sua conta...</div>;
  }

  if (error || !user) {
    const unauthorized = error instanceof ApiError && error.status === 401;
    return (
      <div className="stack">
        <div className="status error" role="alert">
          <p>Não foi possível carregar os dados da conta.</p>
          {unauthorized ? <Link to="/login">Ir para login</Link> : null}
        </div>
        <Link className="button" to="/propriedades">Voltar para propriedades</Link>
      </div>
    );
  }

  return (
    <div className="stack account-page">
      <section className="card stack">
        <p className="eyebrow">Sua conta</p>
        <h1>{user.name}</h1>
        <p className="muted">Dados da sessão atual usados para isolar suas propriedades e registros.</p>
        <dl className="account-definitions">
          <div>
            <dt>E-mail</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Situação</dt>
            <dd>{user.is_active ? "Ativa" : "Inativa"}</dd>
          </div>
          <div>
            <dt>Membro desde</dt>
            <dd>{formatDate(user.created_at)}</dd>
          </div>
        </dl>
      </section>

      <section className="help-grid" aria-label="Atalhos da conta">
        <Link className="card stack help-card account-link" to="/propriedades">
          <h2>Minhas propriedades</h2>
          <p className="muted">Abrir a galeria e continuar de onde parou.</p>
        </Link>
        <Link className="card stack help-card account-link" to="/propriedades/nova">
          <h2>Nova propriedade</h2>
          <p className="muted">Desenhar um novo perímetro no mapa.</p>
        </Link>
        <Link className="card stack help-card account-link" to="/ajuda">
          <h2>Ajuda</h2>
          <p className="muted">Passo a passo e perguntas frequentes.</p>
        </Link>
      </section>

      <section className="card stack">
        <h2>Sessão</h2>
        <p className="muted">Ao sair, esta tela volta a pedir login no próximo acesso às propriedades.</p>
        <div className="action-row">
          <button
            className="button"
            type="button"
            onClick={() => {
              logout();
              navigate("/login");
            }}
          >
            Sair da conta
          </button>
        </div>
      </section>
    </div>
  );
}
