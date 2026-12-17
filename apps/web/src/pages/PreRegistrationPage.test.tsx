import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import PreRegistrationPage from "./PreRegistrationPage";

function fillForm() {
  fireEvent.change(screen.getByLabelText("Nome"), {
    target: { value: "Ana Silva" }
  });
  fireEvent.change(screen.getByLabelText("E-mail"), {
    target: { value: "ana@example.com" }
  });
  fireEvent.change(screen.getByLabelText("Telefone / WhatsApp"), {
    target: { value: "(31) 99999-1234" }
  });
  fireEvent.click(
    screen.getByLabelText("Concordo em receber contato sobre o AgroDigital Twin.")
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PreRegistrationPage", () => {
  it("envia nome, e-mail, telefone normalizado e consentimento", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    render(
      <MemoryRouter>
        <PreRegistrationPage />
      </MemoryRouter>
    );

    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "Enviar pré-registro" }));

    expect(await screen.findByText(/pré-registro enviado/i)).toBeTruthy();
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body).toEqual({
      name: "Ana Silva",
      email: "ana@example.com",
      phone: "31999991234",
      consent: true
    });
  });

  it("exibe erro quando não há consentimento", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(
      <MemoryRouter>
        <PreRegistrationPage />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Ana" }
    });
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "ana@example.com" }
    });
    fireEvent.change(screen.getByLabelText("Telefone / WhatsApp"), {
      target: { value: "31999991234" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Enviar pré-registro" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Confirme que concorda em receber contato."
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("mostra e-mail já registrado sem criar conta", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Este e-mail já fez pré-registro." }), {
          status: 409,
          headers: { "content-type": "application/json" }
        })
      )
    );
    render(
      <MemoryRouter>
        <PreRegistrationPage />
      </MemoryRouter>
    );

    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "Enviar pré-registro" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "já fez pré-registro"
    );
    expect(screen.queryByText("Criar sua conta")).toBeNull();
  });
});
