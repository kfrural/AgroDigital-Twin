export const TOKEN_KEY = "agrodigital.token";
export const TOKEN_CLEARED_EVENT = "agrodigital.token-cleared";
export const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event(TOKEN_CLEARED_EVENT));
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export async function register(input: RegisterInput): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/auth/register`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(input)
    });
  } catch {
    throw new Error("Não foi possível conectar à API.");
  }

  if (response.status === 409) {
    throw new Error("Este e-mail já está cadastrado.");
  }

  if (response.status !== 201) {
    throw new Error("Não foi possível criar a conta. Tente novamente.");
  }
}

export async function login(username: string, password: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/auth/token`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams({ username, password }).toString()
    });
  } catch {
    throw new Error("Não foi possível conectar à API.");
  }

  if (response.status === 401) {
    clearToken();
    throw new Error("Credenciais inválidas.");
  }

  if (!response.ok) {
    throw new Error("Não foi possível entrar. Tente novamente.");
  }

  const payload = (await response.json()) as { access_token?: string };
  if (!payload.access_token) {
    throw new Error("Não foi possível entrar. Tente novamente.");
  }

  setToken(payload.access_token);
  return payload.access_token;
}
