// Motivi e provenienza delle assenze preavvisate.

export const MOTIVI = {
  malattia: { testo: "Malattia", sigla: "M", classi: "bg-rose-500 text-white" },
  infortunio: { testo: "Infortunio", sigla: "I", classi: "bg-red-700 text-white" },
  scuola: { testo: "Scuola / studio", sigla: "S", classi: "bg-sky-500 text-white" },
  famiglia: { testo: "Impegni di famiglia", sigla: "F", classi: "bg-violet-500 text-white" },
  vacanza: { testo: "Vacanza", sigla: "V", classi: "bg-amber-400 text-slate-900" },
  altro: { testo: "Altro", sigla: "A", classi: "bg-slate-500 text-white" },
} as const;
export type Motivo = keyof typeof MOTIVI;

export const SEGNALATA_DA = {
  famiglia: "Famiglia",
  giocatore: "Ragazzo",
  staff: "Staff",
  altro: "Altro",
} as const;
export type Segnalazione = keyof typeof SEGNALATA_DA;

export type Assenza = {
  id: string;
  persona_id: string;
  data_inizio: string;
  data_fine: string;
  motivo: Motivo;
  segnalata_da: Segnalazione;
  note: string | null;
};

// Date in formato AAAA-MM-GG, calcolate in UTC per non avere sorprese con l'ora legale.
export function spostaGiorni(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function lunediDi(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const g = (d.getUTCDay() + 6) % 7; // lunedì = 0
  return spostaGiorni(iso, -g);
}

// La tabella non c'è ancora se la migrazione 0008 non è stata eseguita
export function tabellaMancante(e: { code?: string; message?: string } | null): boolean {
  return Boolean(e && (e.code === "42P01" || e.code === "PGRST205" || e.message?.includes("assenza")));
}
