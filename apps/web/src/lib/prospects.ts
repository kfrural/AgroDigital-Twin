import { BASE_URL } from "@/lib/auth";

export interface ProspectInput {
  name: string;
  email: string;
  phone: string;
  consent: boolean;
}

export async function submitProspect(input: ProspectInput): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/prospects`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        ...input,
        email: input.email.trim().toLowerCase(),
        phone: input.phone.replace(/\D/g, "")
      })
    });
  } catch {
    throw new Error("Não foi possível conectar à API.");
  }

  if (response.status === 409) {
    throw new Error("Este e-mail já fez pré-registro.");
  }

  if (response.status !== 201) {
    throw new Error("Não foi possível enviar o pré-registro. Tente novamente.");
  }
}
