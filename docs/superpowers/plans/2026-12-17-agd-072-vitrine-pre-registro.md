# Vitrine do sistema e pré-registro — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar a landing em vitrine com sete capturas reais de uma propriedade simulada e substituir “Criar conta” por um pré-registro que guarda nome, e-mail e WhatsApp em tabela de possíveis clientes sem criar usuário.

**Architecture:** A vitrine é uma seção `id="sistema"` da landing com abas ARIA; as imagens são capturas da interface autenticada geradas por um script Playwright que intercepta a API com fixtures simuladas. O pré-registro é uma rota pública que chama `POST /api/v1/prospects`, persistindo em `prospects` com consentimento e data, isolada de `users`.

**Tech Stack:** FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2, pytest; React 18, TypeScript, React Router, React Query, Zod, Vitest, Testing Library; Playwright Python para captura; CSS existente.

**Spec:** `docs/superpowers/specs/2026-12-17-vitrine-pre-registro-design.md`

## Global Constraints

- Documentação e comunicação em português do Brasil; identificadores de código em inglês; sem emojis.
- Sem comentários no código.
- Sem credenciais, tokens ou dados reais de produtores no repositório.
- Geometrias em SRID 4326; área e perímetro calculados em UTM antes de hectares.
- Dados simulados precisam de rótulo explícito e fonte “simulado”.
- NDVI, NDWI e clima são observações, nunca diagnóstico, produtividade ou regularização.
- Um único header público; crédito SIPA é o último elemento da página.
- Responsividade em 360, 768, 1024 e 1440 px, sem overflow horizontal.
- Sem gradiente, cartões idênticos, eyebrows redundantes ou novas dependências npm/pip.
- Toda chamada autenticada continua filtrando por `owner_id`/`property_id`; `/prospects` é a única rota pública nova.
- Conforme `AGENTS.md`, não fazer commit nem push sem pedido explícito do usuário.

## Review Focus

- **Telefone com máscara, DDD e `+55`:** aceitar `(31) 99999-1234` e `+55 31 9999-1234`, normalizar para `31999991234` e `553199991234`, rejeitar menos de 10 ou mais de 13 dígitos — teste `test_normalize_phone_accepts_brazilian_formats` e `test_create_prospect_rejects_short_phone` na Task 1, e validação equivalente em `PreRegistrationPage.test.tsx` na Task 2.
- **E-mail normalizado e repetido:** `Ana.Silva@Example.COM` é gravado como `ana.silva@example.com` e um segundo envio responde `409` sem revelar o registro anterior — `test_create_prospect_normalizes_email` e `test_create_prospect_rejects_duplicate_email` na Task 1.
- **Consentimento obrigatório:** `consent: false` ou ausente responde `422`, e `consent_at` é preenchido só quando `true` — `test_create_prospect_requires_consent` na Task 1 e `test_exibe_erro_quando_nao_ha_consentimento` na Task 2.
- **Acesso por teclado e leitor de tela na vitrine:** setas esquerda/direita trocam de aba, `aria-selected` acompanha o painel, e o link `/#sistema` rola até a seção — `LandingShowcase.test.tsx` e `LandingPage.test.tsx` na Task 4.
- **Capturas rotuladas e sem overflow:** cada imagem tem texto “Simulação” e legenda, e a página não cria rolagem horizontal em 360 px — `test_todas_as_abas_tem_selo_de_simulacao` na Task 4 e conferência Playwright na Task 5.

---

### Task 1: API de prospects

**Files:**
- Create: `apps/api/src/agrodigital/routers/prospects.py`
- Create: `apps/api/migrations/versions/0003_prospects.py`
- Create: `apps/api/tests/integration/test_prospects.py`
- Modify: `apps/api/src/agrodigital/models.py`
- Modify: `apps/api/src/agrodigital/schemas.py`
- Modify: `apps/api/src/agrodigital/main.py`
- Modify: `docs/architecture/api.md`

**Interfaces:**
- Consumes: `AuditMixin` e `Base` de `agrodigital.models`; `get_db` de `agrodigital.db`; `EmailStr` do Pydantic.
- Produces: `ProspectCreate(name: str, email: EmailStr, phone: str, consent: bool)`; `ProspectRead(id: UUID, name: str, email: EmailStr, phone: str, consent_at: datetime, created_at: datetime)`; `normalize_phone(value: str) -> str` em `routers/prospects.py`; `POST /api/v1/prospects` com 201 e 409; model `Prospect` com `source: str` e `consent_at: datetime`.

- [x] **Step 1: Escrever os testes de integração que falham**

Em `apps/api/tests/integration/test_prospects.py`, com `pytestmark = pytest.mark.integration`, `client = TestClient(app)` e `app.dependency_overrides[get_db]` apontando para `db_session`, criar:

```python
def test_create_prospect_normalizes_email_and_phone(db_session):
    response = client.post("/api/v1/prospects", json={
        "name": "Ana Silva",
        "email": "Ana.Silva@Example.COM",
        "phone": "(31) 99999-1234",
        "consent": True,
    })
    assert response.status_code == 201
    assert response.json()["email"] == "ana.silva@example.com"
    assert response.json()["phone"] == "31999991234"
    assert response.json()["consent_at"] is not None


def test_create_prospect_rejects_duplicate_email(db_session):
    payload = {"name": "Ana", "email": "ana@example.com", "phone": "31999991234", "consent": True}
    assert client.post("/api/v1/prospects", json=payload).status_code == 201
    second = client.post("/api/v1/prospects", json={**payload, "name": "Outra Ana"})
    assert second.status_code == 409
    assert "pré-registro" in second.json()["detail"]


def test_create_prospect_requires_consent(db_session):
    response = client.post("/api/v1/prospects", json={
        "name": "Ana", "email": "ana@example.com", "phone": "31999991234", "consent": False
    })
    assert response.status_code == 422


def test_create_prospect_rejects_short_phone(db_session):
    response = client.post("/api/v1/prospects", json={
        "name": "Ana", "email": "ana@example.com", "phone": "12345", "consent": True
    })
    assert response.status_code == 422


def test_normalize_phone_accepts_brazilian_formats():
    assert normalize_phone("(31) 99999-1234") == "31999991234"
    assert normalize_phone("+55 31 9999-1234") == "553199991234"


def test_create_prospect_does_not_create_user(db_session):
    before = db_session.scalar(select(func.count()).select_from(User))
    client.post("/api/v1/prospects", json={
        "name": "Ana", "email": "ana@example.com", "phone": "31999991234", "consent": True
    })
    assert db_session.scalar(select(func.count()).select_from(User)) == before
```

- [x] **Step 2: Rodar os testes e confirmar a falha**

Run: `cd apps/api && DATABASE_URL=postgresql+psycopg://agrodigital:agrodigital@localhost:5432/agrodigital uv run pytest tests/integration/test_prospects.py -q -m integration`
Expected: FAIL com `ImportError` de `agrodigital.routers.prospects` e `404` nas chamadas.

- [x] **Step 3: Implementar model, migration, schemas e router**

Em `models.py`, declarar `class Prospect(AuditMixin, Base)` com `__tablename__ = "prospects"`, `id` UUID primário com `default=uuid.uuid4`, `name` `String(120)`, `email` `String(255)`, `phone` `String(32)`, `source` `String(64)`, `consent_at` `DateTime(timezone=True)` não nulo.

Em `migrations/versions/0003_prospects.py`, `revision = "0003"` e `down_revision = "0002"`, criar as colunas acima com `created_at`/`updated_at` via `server_default=sa.func.now()`, e `op.create_index("ix_prospects_email", "prospects", ["email"], unique=True)`.

Em `schemas.py`, `ProspectCreate` com `name` 1–120, `email: EmailStr`, `phone: str` 10–128 e `consent: bool`; `@field_validator("consent")` rejeita `False` com `Confirme que concorda em ser contatado.`; `@field_validator("phone")` chama `normalize_phone` e exige 10–13 dígitos. `ProspectRead(ORMModel)` com `id`, `name`, `email`, `phone`, `consent_at`, `created_at`.

Em `routers/prospects.py`, `router = APIRouter(prefix="/prospects", tags=["prospects"])`; `normalize_phone(value: str) -> str` remove não dígitos; `create_prospect(payload: ProspectCreate, session: Session = Depends(get_db)) -> ProspectRead` normaliza e-mail para minúsculas, grava `source="landing"` e `consent_at=func.now()`, trata `IntegrityError` com `HTTPException(409, "Este e-mail já fez pré-registro.")` e responde 201. Sem `get_current_user` na dependência. Registrar `app.include_router(prospects.router, prefix=settings.api_v1_prefix)` em `main.py`.

- [x] **Step 4: Rodar os testes e confirmar a passagem**

Run: `cd apps/api && DATABASE_URL=postgresql+psycopg://agrodigital:agrodigital@localhost:5432/agrodigital uv run pytest tests/integration/test_prospects.py -q -m integration`
Expected: 6 passed.

- [x] **Step 5: Documentar o contrato**

Em `docs/architecture/api.md`, acrescentar a linha `POST /api/v1/prospects` com corpo `{name, email, phone, consent}`, respostas 201/409/422 e a observação de que não cria usuário nem token.

- [x] **Step 6: Verificar o task**

Run: `make lint && make typecheck`
Expected: sem erros.

---

### Task 2: Cliente e página de pré-registro

**Files:**
- Create: `apps/web/src/lib/prospects.ts`
- Create: `apps/web/src/pages/PreRegistrationPage.tsx`
- Create: `apps/web/src/pages/PreRegistrationPage.test.tsx`
- Modify: `apps/web/src/app/App.tsx`
- Modify: `apps/web/src/App.test.tsx`

**Interfaces:**
- Consumes: `BASE_URL` de `@/lib/auth`.
- Produces: `ProspectInput { name: string; email: string; phone: string; consent: boolean }`, `submitProspect(input: ProspectInput) -> Promise<void>`, rota `/pre-registro`.

- [x] **Step 1: Escrever os testes do cliente e da página**

Em `PreRegistrationPage.test.tsx`, com `MemoryRouter`, `QueryClientProvider` e `fetch` stubado:

```typescript
it("envia nome, e-mail, telefone normalizado e consentimento", async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
  render(<PreRegistrationPage />);
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana Silva" } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "ana@example.com" } });
  fireEvent.change(screen.getByLabelText("Telefone / WhatsApp"), { target: { value: "(31) 99999-1234" } });
  fireEvent.click(screen.getByLabelText("Concordo em receber contato sobre o AgroDigital Twin."));
  fireEvent.click(screen.getByRole("button", { name: "Enviar pré-registro" }));
  expect(await screen.findByText(/pré-registro enviado/i)).toBeTruthy();
  const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
  expect(body).toEqual({ name: "Ana Silva", email: "ana@example.com", phone: "31999991234", consent: true });
});

it("exibe erro quando não há consentimento", async () => {
  render(<PreRegistrationPage />);
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana" } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "ana@example.com" } });
  fireEvent.change(screen.getByLabelText("Telefone / WhatsApp"), { target: { value: "31999991234" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar pré-registro" }));
  expect((await screen.findByRole("alert")).textContent).toContain("Confirme que concorda em receber contato.");
  expect(vi.mocked(fetch)).not.toHaveBeenCalled();
});

it("mostra e-mail já registrado sem criar conta", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ detail: "Este e-mail já fez pré-registro." }), { status: 409 })
  ));
  render(<PreRegistrationPage />);
  // preencher os quatro campos como no primeiro teste
  fireEvent.click(screen.getByRole("button", { name: "Enviar pré-registro" }));
  expect((await screen.findByRole("alert")).textContent).toContain("já fez pré-registro");
  expect(screen.queryByText("Criar sua conta")).toBeNull();
});
```

- [x] **Step 2: Rodar os testes e confirmar a falha**

Run: `npm --prefix apps/web run test -- src/pages/PreRegistrationPage.test.tsx`
Expected: FAIL com módulo `PreRegistrationPage` inexistente.

- [x] **Step 3: Implementar cliente e página**

Em `lib/prospects.ts`, exportar `ProspectInput` e `submitProspect(input): Promise<void>`, com `fetch(`${BASE_URL}/prospects`, {method:"POST", headers, body: JSON.stringify(input)})`; 201 resolve; 409 lança `Este e-mail já fez pré-registro.`; demais status e erro de rede lançam mensagens curtas em português. Remover não dígitos do telefone antes de enviar.

Em `PreRegistrationPage.tsx`, formulário controlado com Zod (nome 1–120, e-mail válido, telefone 10–13 dígitos após normalização, `consent: z.literal(true)`), layout de duas colunas de `RegisterPage`, `aria-label` nos campos conforme os testes, checkbox com o rótulo exato, botão `Enviar pré-registro`, estados de erro `role="alert"`, sucesso com `Pré-registro enviado.` e link `Quero criar minha conta agora` para `/cadastro`. Não chamar `register` nem `login`.

Em `App.tsx`, acrescentar `<Route path="/pre-registro" element={<PreRegistrationPage />} />` ao lado de `/cadastro`.

- [x] **Step 4: Rodar os testes e confirmar a passagem**

Run: `npm --prefix apps/web run test -- src/pages/PreRegistrationPage.test.tsx`
Expected: 3 passed.

- [x] **Step 5: Ajustar teste de rota**

Em `App.test.tsx`, trocar a asserção `getByRole("link", { name: "Criar conta" })` por `getByRole("link", { name: "Pré registro" })` com `href` `/pre-registro`, e acrescentar caso `renderApp("/pre-registro")` verificando o `h1` `Deixe seu contato` e que o campo senha não existe.

Run: `npm --prefix apps/web run test -- src/App.test.tsx`
Expected: PASS.

---

### Task 3: CTAs e navegação pública

**Files:**
- Modify: `apps/web/src/components/public/PublicHeader.tsx`
- Modify: `apps/web/src/components/landing/LandingHero.tsx`
- Modify: `apps/web/src/components/landing/LandingCta.tsx`
- Modify: `apps/web/src/pages/LandingPage.test.tsx`

**Interfaces:**
- Consumes: rota `/pre-registro` da Task 2.
- Produces: link `Conheça o sistema` para `/#sistema` e três CTAs `Pré registro`.

- [x] **Step 1: Escrever o teste que falha**

Em `LandingPage.test.tsx`, trocar `getAllByRole("link", { name: "Criar conta" })` por `getAllByRole("link", { name: "Pré registro" })` e `href` `/pre-registro`. Acrescentar, em teste separado com `MemoryRouter`, que `PublicHeader` tem `Conheça o sistema` com `href="/#sistema"` e que `screen.queryAllByRole("banner")` tem comprimento 1 quando o header é renderizado.

- [x] **Step 2: Rodar o teste e confirmar a falha**

Run: `npm --prefix apps/web run test -- src/pages/LandingPage.test.tsx`
Expected: FAIL porque os links ainda dizem “Criar conta”.

- [x] **Step 3: Trocar rótulos e destinos**

Em `PublicHeader.tsx`, trocar `Criar conta` por `Pré registro`, destino `/pre-registro`, e inserir `<Link to="/#sistema">Conheça o sistema</Link>` depois de `Dados e limites`. Em `LandingHero.tsx` e `LandingCta.tsx`, trocar o texto e o destino do CTA primário; manter `Já tenho conta` em `/login`. Em `LandingCta.tsx`, trocar `Crie a conta...` por `Deixe seu contato para receber o acesso quando a vitrine abrir.`

- [x] **Step 4: Rodar o teste e confirmar a passagem**

Run: `npm --prefix apps/web run test -- src/pages/LandingPage.test.tsx src/App.test.tsx`
Expected: PASS, com `Criar conta` ausente da landing e do header.

---

### Task 4: Seção de vitrine com abas

**Files:**
- Create: `apps/web/src/components/landing/LandingShowcase.tsx`
- Create: `apps/web/src/components/landing/LandingShowcase.test.tsx`
- Modify: `apps/web/src/components/landing/landingContent.ts`
- Modify: `apps/web/src/pages/LandingPage.tsx`
- Modify: `apps/web/src/styles/app.css`

**Interfaces:**
- Consumes: imagens em `/showcase/<slug>.png` da Task 5.
- Produces: `export const showcasePanels: Array<{ id: string; tab: string; image: string; alt: string; caption: string; note: string }>` em `landingContent.ts`; componente `LandingShowcase` com seção `id="sistema"`.

**Slugs exatos:** `perimetro`, `elementos`, `desenho`, `camadas`, `analise`, `observacoes`, `exportacao`.

- [x] **Step 1: Escrever os testes da vitrine**

Em `LandingShowcase.test.tsx`:

```typescript
it("troca de painel com seta e mantém aria-selected", () => {
  render(<LandingShowcase />);
  const first = screen.getByRole("tab", { name: "Perímetro" });
  expect(first.getAttribute("aria-selected")).toBe("true");
  fireEvent.keyDown(first, { key: "ArrowRight" });
  expect(screen.getByRole("tab", { name: "Elementos" }).getAttribute("aria-selected")).toBe("true");
  expect(screen.getByRole("tabpanel").textContent).toContain("inventário");
});

it("todas as abas têm selo de simulação e legenda", () => {
  render(<LandingShowcase />);
  for (const tab of showcasePanels) {
    fireEvent.click(screen.getByRole("tab", { name: tab.tab }));
    expect(screen.getByRole("tabpanel").textContent).toMatch(/simulaç/i);
    expect(screen.getByRole("img", { name: tab.alt })).toBeTruthy();
  }
});
```

Em `LandingPage.test.tsx`, acrescentar `document.getElementById("sistema")` não nulo e `renderLandingPage("/#sistema")` chamando `scrollIntoView`.

- [x] **Step 2: Rodar os testes e confirmar a falha**

Run: `npm --prefix apps/web run test -- src/components/landing/LandingShowcase.test.tsx src/pages/LandingPage.test.tsx`
Expected: FAIL por módulo ausente.

- [x] **Step 3: Implementar conteúdo, componente e estilos**

Em `landingContent.ts`, exportar `showcasePanels` com os sete slugs, rótulos `Perímetro`, `Elementos`, `Desenho`, `Camadas`, `Análise`, `Observações`, `Exportação`, textos da tabela do design doc e `alt` descrevendo a tela capturada. A legenda de `elementos` começa com `Inventário simulado:` para satisfazer o teste de troca de painel.

Em `LandingShowcase.tsx`, seção `id="sistema"` com `h2` `Conheça o sistema`, `role="tablist"` com sete botões `role="tab"` (`aria-controls`, `aria-selected`, `tabIndex` 0/-1), `onKeyDown` para `ArrowRight`/`ArrowLeft` com foco no botão seguinte, e um `role="tabpanel"` com `<img src={`/showcase/${panel.image}.png`} loading="lazy">`, selo `Simulação — dados gerados para demonstração` e legenda com `panel.caption` e `panel.note`.

Em `LandingPage.tsx`, renderizar `<LandingShowcase />` entre `LandingCapabilities` e `LandingWorkflow`, sem alterar `useEffect` da âncora.

Em `app.css`, estilos com a faixa de abas em régua tipográfica, painel único com moldura fina, selo em monoespaçado, `overflow-x: auto` só na régua e breakpoint em 768 px; sem gradiente e sem cartões idênticos.

- [x] **Step 4: Rodar os testes e confirmar a passagem**

Run: `npm --prefix apps/web run test -- src/components/landing/LandingShowcase.test.tsx src/pages/LandingPage.test.tsx`
Expected: PASS.

- [x] **Step 5: Verificar frontend**

Run: `npm --prefix apps/web run lint && npm --prefix apps/web run typecheck && npm --prefix apps/web run build`
Expected: sem erros.

---

### Task 5: Capturas reais com dados simulados

**Files:**
- Create: `scripts/showcase_fixtures.py`
- Create: `scripts/test_showcase_fixtures.py`
- Create: `scripts/capture_showcase.py`
- Create: `apps/web/public/showcase/perimetro.png`
- Create: `apps/web/public/showcase/elementos.png`
- Create: `apps/web/public/showcase/desenho.png`
- Create: `apps/web/public/showcase/camadas.png`
- Create: `apps/web/public/showcase/analise.png`
- Create: `apps/web/public/showcase/observacoes.png`
- Create: `apps/web/public/showcase/exportacao.png`

**Interfaces:**
- Consumes: schemas de `apps/web/src/lib/schemas.ts` e rotas de `apps/web/src/app/App.tsx`.
- Produces: sete PNGs em `apps/web/public/showcase/` com os slugs da Task 4.

- [x] **Step 1: Criar fixtures determinísticas**

Em `scripts/showcase_fixtures.py`, exportar `PROPERTY_ID = "11111111-1111-4111-8111-111111111111"` e funções `property_payload()`, `element_payloads()`, `terrain_payload()`, `indicator_payloads()`, `alert_payloads()`. Usar polígono em `-43.94..-43.92 / -19.93..-19.91`, `area_ha=86.4`, `perimeter_m=3820`, `municipality="Viçosa"`, `state="MG"`, `validation_status="validated"`, `geometry_source="simulado"`, `created_at="2026-12-01T10:00:00Z"`; quatro elementos (`casa`, `lago`, `lavoura`, `curral`) com `attributes: {"source": "simulado", "simulated": true}`, `detection_method="simulado"`, `observed_at="2026-12-01T10:00:00Z"`, `validation_status="reviewed"`; terreno com `status="ok"`, `stale=false`, duas feições de vegetação e uma de água, `topography` com quatro amostras; dois indicadores `NDVI` e `NDWI` e dois alertas com `severity` `warning` e `info`, todos `kind` e `method` contendo `simulado`.

- [x] **Step 2: Criar o script de captura**

Em `scripts/capture_showcase.py`, iniciar `npm --prefix apps/web run dev -- --host 127.0.0.1 --port 4173 --strictPort`, abrir Chromium headless a `http://127.0.0.1:4173`, injetar `sessionStorage.setItem("agrodigital.token","simulado")` com `context.add_init_script`, e registrar `page.route("**/api/v1/**", handler)` devolvendo os fixtures para `/properties`, `/properties/<id>`, `/elements`, `/terrain`, `/indicators`, `/alerts` e `[]` para o resto; abortar requisições de tiles externos. O executável do Chromium vem de `CHROME_PATH`, do cache do Playwright ou do PATH. Para cada par (slug, rota, seletor), esperar o seletor, alinhar o topo no viewport e salvar um clip de no máximo 1440×1000 em `apps/web/public/showcase/<slug>.png`:

| slug | rota | seletor |
|---|---|---|
| perimetro | `/propriedades/<id>?view=painel` | `.workspace-split__map` |
| elementos | `/propriedades/<id>?view=painel` | `section[aria-labelledby="areas-title"]` |
| desenho | `/propriedades/<id>?view=painel` | `.workspace-split__drawing` |
| camadas | `/propriedades/<id>?view=painel` | `.workspace` |
| analise | `/propriedades/<id>?view=analise` | `.workspace-panel` |
| observacoes | `/propriedades/<id>/recomendacoes` | `.recommendations-page` |
| exportacao | `/propriedades/<id>?view=analise` | `.report-document` |

Os seletores do plano original foram ajustados ao DOM real: não existem `.property-page` nem `.property-analysis-panel`, e `/detalhe` redireciona para o desenho, repetindo a captura anterior. Usar `subprocess.Popen` com `start_new_session=True` e encerrar o processo no `finally`.

- [x] **Step 3: Rodar a captura e conferir os arquivos**

Run: `python3 scripts/capture_showcase.py`
Expected: sete PNGs criados, cada um com mais de 10 kB, e nenhuma requisição a domínio externo de tiles registrada no terminal.

- [x] **Step 4: Conferir as imagens no navegador**

Run: `python3 - <<'PY'`
Usar Playwright para abrir `/`, checar que as sete imagens carregam (`naturalWidth > 0`), que `document.documentElement.scrollWidth <= window.innerWidth` em 1440, 1024, 768 e 360 px, e que há exatamente um `<header>` e o crédito SIPA é o último texto do rodapé.
Expected: PASS sem overflow.

- [x] **Step 5: Verificar o build com os assets**

Run: `npm --prefix apps/web run build && ls apps/web/dist/showcase | wc -l`
Expected: `7`.

---

### Task 6: Documentação e verificação final

**Files:**
- Modify: `docs/superpowers/specs/2026-12-17-vitrine-pre-registro-design.md`
- Modify: `docs/superpowers/plans/2026-12-17-agd-072-vitrine-pre-registro.md`
- Modify: `docs/README.md`
- Modify: `docs/product/visao-geral.md`
- Modify: `docs/architecture/seguranca-lgpd.md`
- Modify: `apps/web/README.md`

**Interfaces:**
- Consumes: entregas das Tasks 1–5.
- Produces: documentação coerente com o que foi implementado.

- [x] **Step 1: Atualizar documentação**

No design doc, trocar `Status: proposto` por `aprovado` e acrescentar resolução: consentimento confirmado pelo usuário em 2026-12-17. No plano, marcar as caixas concluídas. Em `docs/README.md`, acrescentar link para o design doc e o plano. Em `docs/product/visao-geral.md`, descrever a vitrine e o pré-registro em dois parágrafos curtos, sem prometer contato automático. Em `docs/architecture/seguranca-lgpd.md`, classificar `prospects` como “Contato comercial”, registrar base `consentimento`, finalidade `retorno sobre acesso ao produto`, e prazo de retenção como pendência a definir. Em `apps/web/README.md`, documentar `/pre-registro`, a seção `/#sistema` e como rodar `python3 scripts/capture_showcase.py`.

- [x] **Step 2: Rodar todas as verificações obrigatórias**

Run:
```bash
make lint
make typecheck
make test
npm --prefix apps/web run lint
npm --prefix apps/web run typecheck
npm --prefix apps/web run test
npm --prefix apps/web run build
docker compose --env-file .env -f infra/docker-compose.yml config -q
```
Expected: todos sem erro; se algum comando não puder rodar, registrar explicitamente o motivo.

- [x] **Step 3: Conferir o board e encerrar**

Rodar `python3 scripts/agent-review.py` e `python3 scripts/agent-test.py`; se falharem por `ModuleNotFoundError: github_agent`, registrar o bloqueio. Conferir em `https://github.com/users/kfrural/projects/13` que AGD-072 está em `Em Andamento`; mover para `Revisão` somente se houver PR aberto. Não fazer commit ou push sem pedido explícito.
