# AGD-055 Identidade visual, jornada pública e cadastro Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar uma landing pública que explica o ciclo do produto com frases honestas sobre o que já existe e um cadastro funcional que leva ao login, sem alterar as telas autenticadas.

**Architecture:** Mantém React Router com casca pública para `/`, `/cadastro` e `/login`. O cliente de autenticação ganha `register()` usando `fetch` direto, evitando o ciclo de import entre `auth.ts` e `api.ts`. A identidade visual é ampliada com SVG autoral e CSS existente; nenhuma dependência nova é adicionada.

**Tech Stack:** React 18, TypeScript, Vite, React Router, Vitest, Testing Library, Zod, CSS.

**Spec:** `docs/superpowers/specs/2026-11-30-identidade-e-cadastro-design.md`

## Global Constraints

- Textos de interface e documentação em português do Brasil; identificadores de código em inglês.
- Sem comentários no código; sem credenciais reais; sem dados de produtores no repositório.
- Sem dependências novas; Zod, fontsource e Testing Library já estão instalados.
- A API de cadastro recebe `name`, `email` e `password`; senha de 8 a 128 caracteres; duplicidade responde `409`.
- O cadastro não retorna token; sucesso redireciona para `/login?registered=1`.
- Nenhuma imagem externa, MapLibre ou requisição de tile nas páginas públicas.
- Sem afirmação de diagnóstico, produtividade, rotina sanitária ou regularização ambiental/fundiária.
- Etapas futuras do ciclo precisam aparecer como `planejado`; etapas disponíveis como `nesta fase`.
- Cada tarefa termina com testes passando. Não fazer commit sem autorização explícita do usuário.

## Review Focus

- Senha curta ou e-mail inválido no cadastro: não pode chamar a API e precisa mostrar erro no campo; teste em Task 4.
- E-mail já cadastrado: precisa mostrar mensagem de conflito sem navegar; teste em Task 4.
- Falha de rede no cadastro: precisa mostrar `Não foi possível conectar à API.` sem criar conta local; teste em Task 1.
- Visitante sem token: `/` e `/cadastro` precisam usar a casca pública e não exigir autenticação; teste em Task 5.
- Etapas `planejado` na landing: precisam estar rotuladas para não sugerir disponibilidade atual; teste em Task 2 e Task 3.
- Validação nativa não pode substituir as mensagens Zod em pt-BR; teste em Task 8.
- O ciclo precisa ser legível em 360 px e os estados precisam constar no nome acessível; teste em Task 8.
- `Como funciona` a partir de `/login` ou `/cadastro` precisa voltar à landing e rolar até a seção; teste em Task 8.
- Cadastro fora do contrato `201` precisa falhar; teste em Task 8.

---

### Task 1: Cliente de cadastro

**Files:**
- Modify: `apps/web/src/lib/auth.ts`
- Test: `apps/web/src/lib/auth.test.ts`

**Interfaces:**
- Consumes: `BASE_URL` já definido em `apps/web/src/lib/auth.ts`.
- Produces: `export interface RegisterInput { name: string; email: string; password: string }` e `export async function register(input: RegisterInput): Promise<void>`.

- [x] **Step 1: Escrever os testes de `register`**

Em `apps/web/src/lib/auth.test.ts`, importar `register` e acrescentar:

```ts
it("envia cadastro como JSON para /auth/register", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
    jsonResponse({ id: "uuid", name: "Ana", email: "ana@exemplo.local" }, 201)
  );
  vi.stubGlobal("fetch", fetchMock);

  await register({ name: "Ana", email: "ana@exemplo.local", password: "senha-teste" });

  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe("/api/v1/auth/register");
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body)).toEqual({
    name: "Ana",
    email: "ana@exemplo.local",
    password: "senha-teste"
  });
  expect(getToken()).toBeNull();
});

it("informa e-mail já cadastrado em 409", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(jsonResponse({ detail: "Email already registered" }, 409))
  );

  await expect(
    register({ name: "Ana", email: "ana@exemplo.local", password: "senha-teste" })
  ).rejects.toThrow("Este e-mail já está cadastrado.");
});

it("informa falha de conexão no cadastro", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

  await expect(
    register({ name: "Ana", email: "ana@exemplo.local", password: "senha-teste" })
  ).rejects.toThrow("Não foi possível conectar à API.");
});
```

- [x] **Step 2: Rodar os testes e confirmar a falha**

Run: `npm --prefix apps/web run test -- --run src/lib/auth.test.ts`
Expected: FAIL porque `register` não existe.

- [x] **Step 3: Implementar `register`**

Em `apps/web/src/lib/auth.ts`, exportar `RegisterInput` e `register(input: RegisterInput): Promise<void>`. Usar `fetch` em `${BASE_URL}/auth/register` com `Accept: application/json`, `Content-Type: application/json` e `JSON.stringify(input)`. Mapear `409` para `Este e-mail já está cadastrado.`, erro de rede para `Não foi possível conectar à API.` e qualquer outra falha para `Não foi possível criar a conta. Tente novamente.` Não chamar `setToken`.

- [x] **Step 4: Rodar os testes e confirmar o sucesso**

Run: `npm --prefix apps/web run test -- --run src/lib/auth.test.ts`
Expected: PASS com todos os testes de `autenticação`.

- [x] **Step 5: Commit (somente se autorizado)**

```bash
git add apps/web/src/lib/auth.ts apps/web/src/lib/auth.test.ts
git commit -m "feat(web): add registration client"
```

---

### Task 2: Traço do ciclo e folha de levantamento

**Files:**
- Create: `apps/web/src/components/ProcessTrail.tsx`
- Create: `apps/web/src/components/ProcessTrail.test.tsx`
- Modify: `apps/web/src/components/SurveySheet.tsx`

**Interfaces:**
- Consumes: nenhum.
- Produces: `export default function ProcessTrail(): JSX.Element`, com `role="img"` e nome acessível iniciando em `Ciclo previsto`.
- Produces: `SurveySheet` continua com o mesmo nome acessível `Folha de levantamento com casa, lago, lavoura e curral`.

- [x] **Step 1: Escrever o teste do `ProcessTrail`**

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ProcessTrail from "./ProcessTrail";

describe("ProcessTrail", () => {
  it("mostra o ciclo previsto com estados honestos", () => {
    render(<ProcessTrail />);

    expect(screen.getByRole("img", { name: /ciclo previsto/i })).toBeTruthy();
    for (const label of [
      "Delimitação",
      "Interpretação",
      "Validação",
      "Enriquecimento",
      "Monitoramento",
      "Análise",
      "Apoio à decisão"
    ]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByText("nesta fase")).toHaveLength(3);
    expect(screen.getAllByText("planejado")).toHaveLength(4);
  });
});
```

- [x] **Step 2: Rodar o teste e confirmar a falha**

Run: `npm --prefix apps/web run test -- --run src/components/ProcessTrail.test.tsx`
Expected: FAIL porque o componente não existe.

- [x] **Step 3: Implementar `ProcessTrail`**

Criar SVG inline autoral com `viewBox="0 0 1120 220"`, `role="img"`, `aria-label="Ciclo previsto: delimitação, interpretação, validação, enriquecimento, monitoramento, análise e apoio à decisão"`, `<title>` com o mesmo texto e sete `<text>` com rótulos e frases da tabela em `### Layout` do design doc. Usar elementos `<path>` para ligar os marcos. Marcar com `nesta fase` Delimitação, Validação e Apoio à decisão; marcar com `planejado` Interpretação, Enriquecimento, Monitoramento e Análise.

- [x] **Step 4: Ampliar `SurveySheet` sem trocar o contrato**

Em `apps/web/src/components/SurveySheet.tsx`, manter `className`, `role`, `aria-label` e `<title>` atuais. Ampliar o `viewBox` para `0 0 720 560`, acrescentar duas curvas de nível, quatro vértices no perímetro, etiquetas de coordenada `E 040`, `E 600`, `N 480`, legenda `FOLHA 01 · LEVANTAMENTO` e escala `1:5.000`. Não usar imagem externa.

- [x] **Step 5: Rodar o teste do componente**

Run: `npm --prefix apps/web run test -- --run src/components/ProcessTrail.test.tsx`
Expected: PASS.

- [x] **Step 6: Commit (somente se autorizado)**

```bash
git add apps/web/src/components/ProcessTrail.tsx apps/web/src/components/ProcessTrail.test.tsx apps/web/src/components/SurveySheet.tsx
git commit -m "feat(web): add process trail and expand survey sheet"
```

---

### Task 3: Landing pública

**Files:**
- Modify: `apps/web/src/pages/LandingPage.tsx`
- Modify: `apps/web/src/pages/LandingPage.test.tsx`

**Interfaces:**
- Consumes: `SurveySheet` e `ProcessTrail` da Task 2.
- Produces: nenhuma interface exportada; rotas esperadas `/cadastro` e `/login`.

- [x] **Step 1: Reescrever os testes da landing**

Substituir `apps/web/src/pages/LandingPage.test.tsx` por:

```tsx
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import LandingPage from "./LandingPage";

function renderLandingPage() {
  render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>
  );
}

describe("LandingPage", () => {
  it("oferece cadastro e login na chamada principal", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Sua propriedade, organizada em uma folha."
    );
    expect(
      screen.getByRole("link", { name: "Criar minha conta" }).getAttribute("href")
    ).toBe("/cadastro");
    expect(screen.getByRole("link", { name: "Entrar" }).getAttribute("href")).toBe(
      "/login"
    );
  });

  it("explica o ciclo previsto em sete marcos", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { name: "Como funciona" })).toBeTruthy();
    expect(screen.getAllByText("nesta fase")).toHaveLength(3);
    expect(screen.getAllByText("planejado")).toHaveLength(4);
  });

  it("mostra os quatro elementos e o limite das observações", () => {
    renderLandingPage();

    expect(screen.getByRole("heading", { name: "O que fica na folha" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "O que é observação" })).toBeTruthy();
    for (const label of ["Casa", "Lago", "Lavoura", "Curral"]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(
      screen.getByText(/não substituem diagnóstico/i)
    ).toBeTruthy();
  });
});
```

- [x] **Step 2: Rodar os testes e confirmar a falha**

Run: `npm --prefix apps/web run test -- --run src/pages/LandingPage.test.tsx`
Expected: FAIL porque os textos e seções ainda são antigos.

- [x] **Step 3: Reescrever `LandingPage`**

Em `apps/web/src/pages/LandingPage.tsx`, manter `<main className="landing-page">` e usar `<SurveySheet />`. Substituir o título por `Sua propriedade, organizada em uma folha.`, o kicker por `Do terreno à folha de acompanhamento` e o lead por texto que diga que perímetro, elementos e observações ficam em uma folha privada. Criar `.landing-actions` com links `Criar minha conta` para `/cadastro` e `Entrar` para `/login`. Acrescentar seções com headings `Como funciona`, `O que fica na folha` e `O que é observação`; usar `<ProcessTrail />` na primeira e manter a lista de casa, lago, lavoura e curral na segunda. Na terceira, explicar origem, data e método e dizer que as observações não substituem diagnóstico.

- [x] **Step 4: Rodar os testes e confirmar o sucesso**

Run: `npm --prefix apps/web run test -- --run src/pages/LandingPage.test.tsx`
Expected: PASS.

- [x] **Step 5: Commit (somente se autorizado)**

```bash
git add apps/web/src/pages/LandingPage.tsx apps/web/src/pages/LandingPage.test.tsx
git commit -m "feat(web): rebuild public landing"
```

---

### Task 5: Navegação pública e rota de cadastro

**Files:**
- Modify: `apps/web/src/app/PublicShell.tsx`
- Modify: `apps/web/src/app/App.tsx`
- Modify: `apps/web/src/App.test.tsx`

**Interfaces:**
- Consumes: `RegisterPage` da Task 4.
- Produces: rota pública `/cadastro` disponível sem token.

- [x] **Step 1: Escrever os testes de navegação e rota**

Em `apps/web/src/App.test.tsx`, trocar as duas asserções do título antigo em `mostra a landing na rota inicial quando não há token` e `volta à landing quando a API responde 401` para `Sua propriedade, organizada em uma folha.` e acrescentar:

```tsx
it("oferece cadastro na casca pública", () => {
  renderApp("/cadastro");

  expect(screen.getByRole("link", { name: "Criar conta" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Criar sua conta" })).toBeTruthy();
});
```

- [x] **Step 2: Rodar os testes e confirmar a falha**

Run: `npm --prefix apps/web run test -- --run src/App.test.tsx`
Expected: FAIL porque a rota e o link não existem.

- [x] **Step 3: Atualizar `PublicShell`**

Em `apps/web/src/app/PublicShell.tsx`, manter a marca e a nav `aria-label="Acesso"`. Acrescentar link interno `href="#como-funciona"` com texto `Como funciona`, manter `Entrar` para `/login` e acrescentar `Criar conta` para `/cadastro` com classe `public-nav__register`. No rodapé, manter `SRID 4326`, acrescentar a frase sobre uso responsável das observações e `Tipografia IBM Plex (SIL OFL)`.

- [x] **Step 4: Registrar a rota**

Em `apps/web/src/app/App.tsx`, importar `RegisterPage` de `@/pages/RegisterPage` e acrescentar `<Route path="/cadastro" element={<RegisterPage />} />` depois de `/login`.

- [x] **Step 5: Rodar os testes e confirmar o sucesso**

Run: `npm --prefix apps/web run test -- --run src/App.test.tsx`
Expected: PASS.

- [x] **Step 6: Commit (somente se autorizado)**

```bash
git add apps/web/src/app/PublicShell.tsx apps/web/src/app/App.tsx apps/web/src/App.test.tsx
git commit -m "feat(web): add public registration route"
```

---

### Task 4: Tela de cadastro

**Files:**
- Create: `apps/web/src/pages/RegisterPage.tsx`
- Create: `apps/web/src/pages/RegisterPage.test.tsx`

**Interfaces:**
- Consumes: `register` e `RegisterInput` da Task 1.
- Produces: `export default function RegisterPage(): JSX.Element`.

- [x] **Step 1: Escrever os testes de validação e erro**

Crie `apps/web/src/pages/RegisterPage.test.tsx` com o mesmo padrão de `LoginPage.test.tsx`: `MemoryRouter`, `Route` para `/cadastro`, `/login` com `<div>Login</div>` e `/` com `<div>Home</div>`. Inclua:

```tsx
it("não chama a API com senha curta", () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  renderRegisterPage();

  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana" } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "ana@exemplo.local" } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "curta" } });
  fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));

  expect(fetchMock).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toBe(
    "A senha precisa ter pelo menos 8 caracteres."
  );
});

it("mostra conflito sem sair da página", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: "Email already registered" }), {
        status: 409
      })
    )
  );
  renderRegisterPage();
  fillAndSubmit();

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Este e-mail já está cadastrado."
  );
  expect(screen.queryByText("Login")).toBeNull();
});
```

`fillAndSubmit()` deve preencher Nome com `Ana`, E-mail com `ana@exemplo.local`, Senha com `senha-teste` e clicar em `Criar conta`.

- [x] **Step 2: Escrever o teste de sucesso**

```tsx
it("cria conta e abre o login com confirmação", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "uuid",
          name: "Ana",
          email: "ana@exemplo.local",
          is_active: true,
          created_at: "2026-11-30T00:00:00Z"
        }),
        { status: 201, headers: { "content-type": "application/json" } }
      )
    )
  );
  renderRegisterPage();
  fillAndSubmit();

  expect(await screen.findByText("Login")).toBeTruthy();
});
```

- [x] **Step 3: Rodar os testes e confirmar a falha**

Run: `npm --prefix apps/web run test -- --run src/pages/RegisterPage.test.tsx`
Expected: FAIL porque a página não existe.

- [x] **Step 4: Implementar `RegisterPage`**

Em `apps/web/src/pages/RegisterPage.tsx`, usar `useState`, `useNavigate`, `z` de `zod` e `register` de `@/lib/auth`. Definir schema local com `name` de 1 a 120 caracteres, `email` válido e `password` de 8 a 128 caracteres; mensagens exatas: `Informe seu nome.`, `Informe um e-mail válido.` e `A senha precisa ter pelo menos 8 caracteres.`. Renderizar `<main className="register-page">`, `<h1>Criar sua conta</h1>`, labels `Nome`, `E-mail`, `Senha`, ajuda `Usamos nome, e-mail e senha para criar sua conta e acessar suas propriedades, que ficam privadas por padrão.`, alerta `role="alert"` quando houver erro e botão `Criar conta`. No submit válido, chamar `register` e navegar para `/login?registered=1`; em erro, exibir `caught instanceof Error ? caught.message : "Não foi possível criar a conta. Tente novamente."`.

- [x] **Step 5: Rodar os testes e confirmar o sucesso**

Run: `npm --prefix apps/web run test -- --run src/pages/RegisterPage.test.tsx`
Expected: PASS.

- [x] **Step 6: Commit (somente se autorizado)**

```bash
git add apps/web/src/pages/RegisterPage.tsx apps/web/src/pages/RegisterPage.test.tsx
git commit -m "feat(web): add registration page"
```

---

### Task 6: Login com confirmação de cadastro

**Files:**
- Modify: `apps/web/src/pages/LoginPage.tsx`
- Modify: `apps/web/src/pages/LoginPage.test.tsx`

**Interfaces:**
- Consumes: query string `registered=1` via `useSearchParams` do React Router.
- Produces: nenhuma interface exportada.

- [x] **Step 1: Escrever o teste da confirmação**

Tornar `renderLoginPage` parametrizável com `initialEntry = "/login"` e acrescentar:

```tsx
it("confirma a criação da conta ao chegar do cadastro", () => {
  renderLoginPage("/login?registered=1");

  expect(screen.getByRole("status").textContent).toBe(
    "Conta criada. Entre com seu e-mail e senha."
  );
});
```

- [x] **Step 2: Rodar o teste e confirmar a falha**

Run: `npm --prefix apps/web run test -- --run src/pages/LoginPage.test.tsx`
Expected: FAIL porque o aviso não existe.

- [x] **Step 3: Implementar o aviso**

Em `apps/web/src/pages/LoginPage.tsx`, importar `useSearchParams`, obter `[searchParams]`, derivar `wasRegistered = searchParams.get("registered") === "1"` e renderizar, antes do formulário, `<div className="status success" role="status">Conta criada. Entre com seu e-mail e senha.</div>` quando `wasRegistered`. Acrescentar link `Criar conta` para `/cadastro` abaixo do botão de entrada.

- [x] **Step 4: Rodar os testes e confirmar o sucesso**

Run: `npm --prefix apps/web run test -- --run src/pages/LoginPage.test.tsx`
Expected: PASS.

- [x] **Step 5: Commit (somente se autorizado)**

```bash
git add apps/web/src/pages/LoginPage.tsx apps/web/src/pages/LoginPage.test.tsx
git commit -m "feat(web): confirm account creation on login"
```

---

### Task 7: Estilos e documentação

**Files:**
- Modify: `apps/web/src/styles/app.css`
- Modify: `apps/web/README.md`
- Modify: `docs/architecture/api.md`
- Modify: `docs/README.md`

**Interfaces:**
- Consumes: classes introduzidas nas Tasks 2 a 6.
- Produces: nenhuma interface exportada.

- [x] **Step 1: Ajustar os estilos**

Em `apps/web/src/styles/app.css`, usar somente tokens existentes e acrescentar regras para `.landing-actions`, `.process-trail`, `.register-page`, `.public-nav__register`, `.public-footer__credit` e `.status.success`. Manter foco visível, contraste legível e responsividade em telas pequenas; envolver mudanças de movimento em `@media (prefers-reduced-motion: reduce)` quando houver animação.

- [x] **Step 2: Corrigir o README do frontend**

Em `apps/web/README.md`, substituir a frase `Não há cadastro de usuário na interface: os usuários vêm da API ou do seed, e credenciais de exemplo em documentação são apenas placeholders.` por texto que diga que `/cadastro` envia nome, e-mail e senha para `POST /auth/register`, redireciona para `/login?registered=1` e não guarda token no cadastro.

- [x] **Step 3: Corrigir o contrato da API**

Em `docs/architecture/api.md`, na seção `POST /auth/register`, trocar a resposta envelopada por `201 Created` com corpo `id`, `name`, `email`, `is_active` e `created_at`, documentar senha de 8 a 128 caracteres e `409` com `Email already registered`.

- [x] **Step 4: Indexar design doc e plano**

Em `docs/README.md`, acrescentar em `## Spec e planos` as entradas:

```markdown
- [Design doc de identidade, jornada pública e cadastro](../docs/superpowers/specs/2026-11-30-identidade-e-cadastro-design.md)
- [Plano de identidade, jornada pública e cadastro](../docs/superpowers/plans/2026-11-30-identidade-e-cadastro.md)
```

- [x] **Step 5: Verificar todo o frontend**

Run:
```bash
npm --prefix apps/web run lint
npm --prefix apps/web run typecheck
npm --prefix apps/web run test
npm --prefix apps/web run build
```
Expected: todos PASS.

- [x] **Step 6: Verificar API e compose**

Run:
```bash
make PYTHON=/tmp/opencode/venv-agd050/bin/python lint
make PYTHON=/tmp/opencode/venv-agd050/bin/python typecheck
make PYTHON=/tmp/opencode/venv-agd050/bin/python test
docker compose --env-file .env -f infra/docker-compose.yml config -q
```
Expected: todos PASS. Registrar explicitamente qualquer comando que não puder ser executado.

- [x] **Step 7: Conferência visual manual**

Abrir `/` e `/cadastro` em viewport desktop e estreita. Confirmar que a folha de levantamento e o traço do ciclo não estouram o container, que os CTAs são visíveis e que o erro do formulário é legível. Se navegador não estiver disponível, registrar a limitação.

- [x] **Step 8: Commit (somente se autorizado)**

```bash
git add apps/web/README.md apps/web/src/App.test.tsx apps/web/src/app/App.tsx apps/web/src/app/PublicShell.tsx apps/web/src/components/ProcessTrail.test.tsx apps/web/src/components/ProcessTrail.tsx apps/web/src/components/SurveySheet.test.tsx apps/web/src/components/SurveySheet.tsx apps/web/src/lib/auth.test.ts apps/web/src/lib/auth.ts apps/web/src/pages/LandingPage.test.tsx apps/web/src/pages/LandingPage.tsx apps/web/src/pages/LoginPage.test.tsx apps/web/src/pages/LoginPage.tsx apps/web/src/pages/RegisterPage.test.tsx apps/web/src/pages/RegisterPage.tsx apps/web/src/styles/app.css docs/README.md docs/architecture/api.md docs/project/issues.csv docs/superpowers/plans/2026-11-30-identidade-e-cadastro.md docs/superpowers/specs/2026-11-30-identidade-e-cadastro-design.md
git commit -m "feat(web): elevar identidade e cadastro" -m "Refs: AGD-055"
```

---

### Task 8: Correções da revisão pós-commit

**Files:**
- Modify: `apps/web/src/lib/auth.ts`, `apps/web/src/lib/auth.test.ts`
- Modify: `apps/web/src/pages/RegisterPage.tsx`, `apps/web/src/pages/RegisterPage.test.tsx`
- Modify: `apps/web/src/components/ProcessTrail.tsx`, `apps/web/src/components/ProcessTrail.test.tsx`
- Modify: `apps/web/src/app/PublicShell.tsx`, `apps/web/src/pages/LandingPage.tsx`, `apps/web/src/pages/LandingPage.test.tsx`, `apps/web/src/App.test.tsx`
- Modify: `apps/web/src/styles/app.css`
- Modify: `docs/architecture/api.md`, `docs/operations/execucao-e-testes.md`, `docs/superpowers/specs/2026-11-30-identidade-e-cadastro-design.md`, `docs/superpowers/plans/2026-11-30-identidade-e-cadastro.md`

- [x] **Step 1: Fazer o formulário usar apenas as mensagens Zod**

Em `RegisterPage.tsx`, acrescentar `noValidate` ao `<form>` e corrigir as mensagens de limite máximo para `O nome não pode passar de 120 caracteres.` e `A senha não pode passar de 128 caracteres.`. Testes de nome vazio, e-mail inválido e limites máximos em `RegisterPage.test.tsx`.

- [x] **Step 2: Exigir o contrato real de cadastro**

Em `auth.ts`, aceitar somente `response.status === 201` como sucesso. Teste de resposta `200` em `auth.test.ts`.

- [x] **Step 3: Tornar o ciclo responsivo e acessível**

Substituir o SVG do `ProcessTrail.tsx` por lista ordenada semântica com estados no nome acessível. Ajustar `app.css` para traço horizontal no desktop, vertical em telas estreitas e cor `--soil` nos estados. Remover regras mortas `.landing-steps` e `.landing-step*`. Teste de lista com 7 itens em `ProcessTrail.test.tsx`.

- [x] **Step 4: Corrigir a âncora pública**

Em `PublicShell.tsx`, trocar `<a href="#como-funciona">` por `<Link to="/#como-funciona">`. Em `LandingPage.tsx`, rolar até `#como-funciona` quando a rota chegar com esse hash. Teste de `href` em `App.test.tsx` e de rolagem em `LandingPage.test.tsx`.

- [x] **Step 5: Corrigir documentação desatualizada**

Em `docs/operations/execucao-e-testes.md`, substituir a afirmação de que a interface não cadastra usuários pela descrição de `/cadastro` e `POST /api/v1/auth/register`. Em `docs/architecture/api.md`, registrar que o e-mail é normalizado para minúsculas. Registrar no design doc a decisão de usar lista semântica no ciclo e no plano os novos pontos de revisão.

- [x] **Step 6: Repetir a verificação completa**

Rodar os testes focados da Task 8 e, em seguida, lint, typecheck, test e build do frontend, além de lint, typecheck, test da API e `docker compose config -q`. Expected: todos PASS.

- [x] **Step 7: Commit**

```bash
git add apps/web/src/App.test.tsx apps/web/src/app/PublicShell.tsx apps/web/src/components/ProcessTrail.test.tsx apps/web/src/components/ProcessTrail.tsx apps/web/src/lib/auth.test.ts apps/web/src/lib/auth.ts apps/web/src/pages/LandingPage.test.tsx apps/web/src/pages/LandingPage.tsx apps/web/src/pages/RegisterPage.test.tsx apps/web/src/pages/RegisterPage.tsx apps/web/src/styles/app.css docs/architecture/api.md docs/operations/execucao-e-testes.md docs/superpowers/plans/2026-11-30-identidade-e-cadastro.md docs/superpowers/specs/2026-11-30-identidade-e-cadastro-design.md
git commit -m "fix(web): corrigir revisão da jornada pública" -m "Refs: AGD-055"
```
