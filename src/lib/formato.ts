const formatoData = new Intl.DateTimeFormat("it-IT", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

// Le date arrivano dal database come "AAAA-MM-GG".
export function data(valore: string | null | undefined): string {
  if (!valore) return "—";
  return formatoData.format(new Date(`${valore}T00:00:00Z`));
}

export function oggiIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
}

export function testo(valore: FormDataEntryValue | null): string | null {
  if (typeof valore !== "string") return null;
  const pulito = valore.trim();
  return pulito === "" ? null : pulito;
}

export function intero(valore: FormDataEntryValue | null): number | null {
  const t = testo(valore);
  if (t === null) return null;
  const n = Number.parseInt(t, 10);
  return Number.isNaN(n) ? null : n;
}

export function nomeCompleto(p: { nome: string; cognome: string }): string {
  return `${p.cognome} ${p.nome}`;
}
