import { leggiRettangolo, type Misure, type Rettangolo } from "@/lib/seduta";

// Preparatore all'allenamento: se c'è e quali zone della nostra porzione di
// campo occupa, per quanto tempo. Zona e tempi possono restare non definiti.
// I minuti contano dall'inizio dell'allenamento.
export type Presenza = "si" | "no" | "da_definire";
export type Occupazione = {
  chi: string;
  area: Rettangolo | null; // null = zona non definita
  da: number | null; // null = dall'inizio / non definito
  a: number | null; // null = fino alla fine / non definito
  nota: string;
};
export type Preparatore = { presenza: Presenza; occupazioni: Occupazione[]; manuale?: boolean };
// Impostazione del programma: presenza per giorno della settimana (1 = lunedì)
export type ImpostazionePreparatore = { giorni: Record<string, Presenza>; occupazioni: Occupazione[] };

export const PRESENZE: { id: Presenza; nome: string }[] = [
  { id: "si", nome: "Sì" },
  { id: "no", nome: "No" },
  { id: "da_definire", nome: "Da definire" },
];
export const RUOLI_PREPARATORE = ["Preparatore atletico", "Preparatore dei portieri", "Recupero infortunati"];

const presenza = (v: unknown): Presenza => (v === "si" || v === "no" ? v : "da_definire");
const minuto = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= 600 ? n : null;
};

export function leggiOccupazioni(v: unknown, m: Misure): Occupazione[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 8).map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    let da = minuto(o.da);
    let a = minuto(o.a);
    if (da !== null && a !== null && a < da) [da, a] = [a, da];
    return {
      chi: typeof o.chi === "string" ? o.chi.slice(0, 60) : "",
      area: leggiRettangolo(o.area, m),
      da,
      a,
      nota: typeof o.nota === "string" ? o.nota.slice(0, 300) : "",
    };
  });
}

export function leggiPreparatore(v: unknown, m: Misure): Preparatore {
  const o = (v ?? {}) as Record<string, unknown>;
  return { presenza: presenza(o.presenza), occupazioni: leggiOccupazioni(o.occupazioni, m), manuale: o.manuale === true };
}

export function leggiImpostazione(v: unknown, m: Misure): ImpostazionePreparatore {
  const o = (v ?? {}) as Record<string, unknown>;
  const g = (o.giorni ?? {}) as Record<string, unknown>;
  const giorni: Record<string, Presenza> = {};
  for (let i = 1; i <= 7; i++) if (g[String(i)] === "si" || g[String(i)] === "no") giorni[String(i)] = g[String(i)] as Presenza;
  return { giorni, occupazioni: leggiOccupazioni(o.occupazioni, m) };
}

// Come preparatore_del_giorno nel database
export function preparatoreDelGiorno(imp: ImpostazionePreparatore | null, data: string): Preparatore {
  if (!imp) return { presenza: "da_definire", occupazioni: [] };
  const dow = ((new Date(`${data}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const p = imp.giorni[String(dow)] ?? "da_definire";
  return { presenza: p, occupazioni: p === "no" ? [] : imp.occupazioni };
}

export function testoTempo(o: Occupazione, ora: string | null, orarioDopo: (o: string | null, m: number) => string | null): string {
  if (o.da === null && o.a === null) return "Tempi non definiti";
  const f = (m: number) => (ora ? orarioDopo(ora, m) : `${m}'`);
  if (o.da !== null && o.a !== null) return `${f(o.da)}–${f(o.a)}`;
  if (o.da !== null) return `Da ${f(o.da)}`;
  return `Fino a ${f(o.a!)}`;
}

// L'occupazione si sovrappone al periodo [da, a) della seduta?
export function nelPeriodo(o: Occupazione, da: number, a: number): boolean {
  const inizio = o.da ?? 0;
  const fine = o.a ?? Infinity;
  return inizio < a && fine > da;
}

export function siSovrappongono(r: Rettangolo, s: Rettangolo): boolean {
  return r.x < s.x + s.w && s.x < r.x + r.w && r.y < s.y + s.h && s.y < r.y + r.h;
}

const SIGLE = ["", "lun", "mar", "mer", "gio", "ven", "sab", "dom"];
export function riassuntoImpostazione(imp: ImpostazionePreparatore, giorni: number[]): string {
  const si = giorni.filter((g) => imp.giorni[String(g)] === "si").map((g) => SIGLE[g]);
  const no = giorni.filter((g) => imp.giorni[String(g)] === "no").map((g) => SIGLE[g]);
  if (!si.length && !no.length) return "· da definire";
  return `· ${[si.length ? `c'è ${si.join(", ")}` : null, no.length ? `non c'è ${no.join(", ")}` : null].filter(Boolean).join("; ")}`;
}
