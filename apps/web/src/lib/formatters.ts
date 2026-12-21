const numberFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2
});

const validationLabels: Record<string, string> = {
  pending_confirmation: "Pendente de confirmação",
  confirmed: "Confirmado",
  corrected: "Corrigido",
  rejected: "Rejeitado",
  pending: "Pendente",
  validated: "Validado"
};

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatConfidence(value: number): string {
  return `${formatNumber(value * 100)}%`;
}

export function validationLabel(status: string): string {
  return validationLabels[status] ?? status;
}

export function formatDateTime(value: string | null): string {
  if (!value) {
    return "—";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString("pt-BR");
}

export function slugifyFilename(name: string): string {
  const normalized = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "propriedade";
}
