import { leggiRettangolo, type Misure, type Rettangolo } from "@/lib/seduta";

// Preparatori all'allenamento (atletico e dei portieri): se ci sono e, solo
// se ci sono, quali zone del campo occupano e quando. Zona e tempi possono
// restare non definiti. I minuti contano dall'inizio dell'allenamento.
export type Presenza = "si" | "no" | "da_definire";
export type TipoPreparatore = "atletico" | "portieri";
export type ZonaPreparatore = { area: Rettangolo | null; da: number | null; a: number | null };
export type Preparatore = { presenza: Presenza; zone: ZonaPreparatore[] };
export type Preparatori = Record<TipoPreparatore, Preparatore> & { manuale?: boolean };

export const TIPI_PREPARATORE: { id: TipoPreparatore; nome: string; breve: string; colore: string }[] = [
  { id: "atletico", nome: "Preparatore atletico", breve: "Atletico", colore: "#f97316" },
  { id: "portieri", nome: "Preparatore dei portieri", breve: "Portieri", colore: "#0ea5e9" },
];
export const PRESENZE: { id: Presenza; nome: string }[] = [
  { id: "si", nome: "Sì" },
  { id: "no", nome: "No" },
  { id: "da_definire", nome: "?" },
];
export const MAX_ZONE = 4;

const presenza = (v: unknown): Presenza => (v === "si" || v === "no" ? v : "da_definire");
const minuto = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= 600 ? n : null;
};

function leggiZone(v: unknown, m: Misure): ZonaPreparatore[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, MAX_ZONE).map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    let da = minuto(o.da);
    let a = minuto(o.a);
    if (da !== null && a !== null && a < da) [da, a] = [a, da];
    return { area: leggiRettangolo(o.area, m), da, a };
  });
}

function leggiUno(v: unknown, m: Misure): Preparatore {
  const o = (v ?? {}) as Record<string, unknown>;
  const p = presenza(o.presenza);
  // Le zone contano solo se il preparatore c'è
  return { presenza: p, zone: p === "si" ? leggiZone(o.zone ?? o.occupazioni, m) : [] };
}

export const preparatoriVuoti = (): Preparatori => ({
  atletico: { presenza: "da_definire", zone: [] },
  portieri: { presenza: "da_definire", zone: [] },
});

export function leggiPreparatori(v: unknown, m: Misure): Preparatori {
  const o = (v ?? {}) as Record<string, unknown>;
  // Formato precedente: { presenza, occupazioni } = preparatore atletico
  if ("presenza" in o && !("atletico" in o)) {
    return { atletico: leggiUno(o, m), portieri: { presenza: "da_definire", zone: [] }, manuale: o.manuale === true };
  }
  return { atletico: leggiUno(o.atletico, m), portieri: leggiUno(o.portieri, m), manuale: o.manuale === true };
}

// Zone occupate (con il colore del preparatore) nel periodo [da, a) della seduta
export function zoneOccupate(p: Preparatori, da = 0, a = Infinity) {
  return TIPI_PREPARATORE.flatMap((t) =>
    p[t.id].presenza === "si"
      ? p[t.id].zone.filter((z) => z.area && nelPeriodo(z, da, a)).map((z) => ({ area: z.area!, colore: t.colore, tipo: t.id }))
      : [],
  );
}

// La zona si sovrappone al periodo [da, a) della seduta?
export function nelPeriodo(o: { da: number | null; a: number | null }, da: number, a: number): boolean {
  return (o.da ?? 0) < a && (o.a ?? Infinity) > da;
}

export function siSovrappongono(r: Rettangolo, s: Rettangolo): boolean {
  return r.x < s.x + s.w && s.x < r.x + r.w && r.y < s.y + s.h && s.y < r.y + r.h;
}

export function testoTempo(o: { da: number | null; a: number | null }, ora: string | null, orarioDopo: (o: string | null, m: number) => string | null): string {
  if (o.da === null && o.a === null) return "tutto l'allenamento";
  const f = (m: number) => (ora ? orarioDopo(ora, m) : `${m}'`);
  if (o.da !== null && o.a !== null) return `${f(o.da)}–${f(o.a)}`;
  if (o.da !== null) return `dalle ${f(o.da)}`;
  return `fino alle ${f(o.a!)}`;
}

export function testoPresenza(p: Presenza): string {
  return p === "si" ? "c'è" : p === "no" ? "non c'è" : "da definire";
}
