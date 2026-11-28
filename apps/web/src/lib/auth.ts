export const TOKEN_KEY = "agrodigital.token";
export const BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

export async function login(username: string, password: string): Promise<string> {
  const response = await fetch(`${BASE_URL}/auth/token`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams({ username, password }).toString()
  });
  if (!response.ok) {
    throw new Error("Credenciais inválidas");
  }
  const payload = (await response.json()) as { access_token: string };
  setToken(payload.access_token);
  return payload.access_token;
}
