import { leggiPreparatori, preparatoriVuoti, type Preparatori } from "@/lib/preparatore";
import { leggiRettangolo, misureCampo, type Misure, type Rettangolo } from "@/lib/seduta";

// Settimana tipo di un programma: per ogni giorno scelto orari, campo,
// parte di campo e preparatori
export type GiornoTipo = {
  giorno: number; // 1 = lunedì
  ora: string; // HH:MM
  fine: string;
  campo: string;
  porzione: Rettangolo | null;
  configurazione: string | null; // configurazione del campo da cui viene la porzione
  parte: number | null;
  preparatori: Preparatori;
};

export const NOMI_GIORNI = ["", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];
export const SIGLE_GIORNI = ["", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

const orario = (v: unknown): string | null => (typeof v === "string" && /^\d{2}:\d{2}/.test(v) ? v.slice(0, 5) : null);

type CampoMisure = { id: string; lunghezza_m?: number | null; larghezza_m?: number | null; formato_massimo?: number | null };

export function leggiSettimana(v: unknown, campi: CampoMisure[]): GiornoTipo[] {
  if (!Array.isArray(v)) return [];
  const visti = new Set<number>();
  const out: GiornoTipo[] = [];
  for (const x of v) {
    const o = (x ?? {}) as Record<string, unknown>;
    const giorno = Number(o.giorno);
    if (!Number.isInteger(giorno) || giorno < 1 || giorno > 7 || visti.has(giorno)) continue;
    visti.add(giorno);
    const campo = typeof o.campo === "string" ? o.campo : "";
    const m = misureCampo(campi.find((c) => c.id === campo) ?? null);
    out.push({
      giorno,
      ora: orario(o.ora) ?? "18:00",
      fine: orario(o.fine) ?? "19:30",
      campo,
      porzione: leggiRettangolo(o.porzione, m),
      configurazione: typeof o.configurazione === "string" && o.configurazione ? o.configurazione : null,
      parte: Number.isInteger(o.parte) && (o.parte as number) >= 0 && (o.parte as number) <= 20 ? (o.parte as number) : null,
      preparatori: { ...leggiPreparatori(o.preparatori, m), manuale: undefined },
    });
  }
  return out.sort((a, b) => a.giorno - b.giorno);
}

type ProgrammaGrezzo = {
  settimana?: unknown;
  giorni: number[];
  ora_inizio: string;
  ora_fine: string;
  campo_id: string | null;
  porzione?: unknown;
  preparatore?: unknown;
};

// Settimana tipo di un programma; i programmi fatti prima della settimana
// tipo hanno gli stessi valori per tutti i giorni
export function settimanaDelProgramma(p: ProgrammaGrezzo, campi: CampoMisure[]): GiornoTipo[] {
  const s = leggiSettimana(p.settimana, campi);
  if (s.length) return s;
  const m: Misure = misureCampo(campi.find((c) => c.id === p.campo_id) ?? null);
  const imp = (p.preparatore ?? {}) as { giorni?: Record<string, string> };
  return [...p.giorni].sort().map((g) => {
    const prep = preparatoriVuoti();
    const v = imp.giorni?.[String(g)];
    if (v === "si" || v === "no") prep.atletico.presenza = v;
    return {
      giorno: g,
      ora: p.ora_inizio.slice(0, 5),
      fine: p.ora_fine.slice(0, 5),
      campo: p.campo_id ?? "",
      porzione: leggiRettangolo(p.porzione, m),
      configurazione: null,
      parte: null,
      preparatori: prep,
    };
  });
}

export function giornoDellaData(data: string): number {
  return ((new Date(`${data}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
}
