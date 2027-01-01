import { leggiRettangolo, type Misure, type Rettangolo } from "@/lib/seduta";

// Preparatori all'allenamento (atletico e dei portieri): se ci sono e, solo
// se ci sono, quali zone del campo occupano e quando. Zona e tempi possono
// restare non definiti. I minuti contano dall'inizio dell'allenamento.
export type Presenza = "si" | "no" | "da_definire";
export type TipoPreparatore = "atletico" | "portieri";
export type ZonaPreparatore = { area: Rettangolo | null; da: number | null; a: number | null };
// dove (solo per chi lavora o fuori o dentro la nostra parte, es. portieri):
// "fuori" = non ci riguarda, non si indica dove sta; "dentro" = occupa zone
// della nostra parte; assente = da definire
export type Dove = "fuori" | "dentro";
// assente/sostituto: per un singolo allenamento il preparatore previsto
// manca (anche se non c'è un'assenza segnata) e chi lo sostituisce
export type Preparatore = { presenza: Presenza; zone: ZonaPreparatore[]; dove?: Dove; assente?: boolean; sostituto?: string };
export type Preparatori = Record<TipoPreparatore, Preparatore> & { manuale?: boolean };

// soloNostraParte: di lui interessa solo se occupa la nostra parte
export const TIPI_PREPARATORE: { id: TipoPreparatore; nome: string; breve: string; colore: string; soloNostraParte: boolean }[] = [
  { id: "atletico", nome: "Preparatore atletico", breve: "Atletico", colore: "#f97316", soloNostraParte: false },
  { id: "portieri", nome: "Preparatore dei portieri", breve: "Portieri", colore: "#0ea5e9", soloNostraParte: true },
];
const soloNostraParte = (t: TipoPreparatore) => TIPI_PREPARATORE.find((x) => x.id === t)!.soloNostraParte;
export const PRESENZE: { id: Presenza; nome: string }[] = [
  { id: "si", nome: "Sì" },
  { id: "no", nome: "No" },
  { id: "da_definire", nome: "?" },
];
export const MAX_ZONE = 4;
// Colori delle icone: uno solo per dire che c'è, rosso se è assente
export const COLORE_PRESENTE = "#047857";
export const COLORE_ASSENTE = "#dc2626";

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

function leggiUno(v: unknown, m: Misure, tipo: TipoPreparatore): Preparatore {
  const o = (v ?? {}) as Record<string, unknown>;
  const p = presenza(o.presenza);
  if (p !== "si") return { presenza: p, zone: [] };
  const sostituto = typeof o.sostituto === "string" && o.sostituto.trim() ? o.sostituto.trim().slice(0, 80) : undefined;
  const assenza = { ...(o.assente === true ? { assente: true } : {}), ...(sostituto ? { sostituto } : {}) };
  if (!soloNostraParte(tipo)) return { presenza: p, zone: leggiZone(o.zone ?? o.occupazioni, m), ...assenza };
  // Fuori dalla nostra parte non si indica dove sta
  const dove = o.dove === "fuori" || o.dove === "dentro" ? o.dove : undefined;
  return { presenza: p, zone: dove === "dentro" ? leggiZone(o.zone, m) : [], ...(dove ? { dove } : {}), ...assenza };
}

// Il preparatore ha zone da segnare sul campo?
export function haZone(t: TipoPreparatore, p: Preparatore): boolean {
  return p.presenza === "si" && (!soloNostraParte(t) || p.dove === "dentro");
}

// "c'è · fuori dalla nostra parte", "c'è · dove da definire"...
export function testoDove(t: TipoPreparatore, p: Preparatore): string | null {
  if (p.presenza !== "si" || !soloNostraParte(t)) return null;
  return p.dove === "fuori" ? "fuori dalla nostra parte" : p.dove === "dentro" ? null : "dove da definire";
}

export const preparatoriVuoti = (): Preparatori => ({
  atletico: { presenza: "da_definire", zone: [] },
  portieri: { presenza: "da_definire", zone: [] },
});

export function leggiPreparatori(v: unknown, m: Misure): Preparatori {
  const o = (v ?? {}) as Record<string, unknown>;
  // Formato precedente: { presenza, occupazioni } = preparatore atletico
  if ("presenza" in o && !("atletico" in o)) {
    return { atletico: leggiUno(o, m, "atletico"), portieri: { presenza: "da_definire", zone: [] }, manuale: o.manuale === true };
  }
  return { atletico: leggiUno(o.atletico, m, "atletico"), portieri: leggiUno(o.portieri, m, "portieri"), manuale: o.manuale === true };
}

// Zone occupate (con il colore del preparatore) nel periodo [da, a) della seduta
export function zoneOccupate(p: Preparatori, da = 0, a = Infinity) {
  return TIPI_PREPARATORE.flatMap((t) =>
    haZone(t.id, p[t.id])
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

// Chi è il preparatore di un tipo nello staff della squadra e se quel giorno
// ha un'assenza segnata (con l'eventuale sostituto)
export type PersonaPreparatore = { id: string; nome: string; assenza: { motivo: string; sostituto: string | null } | null };
export type StaffPreparatori = Record<TipoPreparatore, PersonaPreparatore[]>;
export const staffVuoto = (): StaffPreparatori => ({ atletico: [], portieri: [] });

// Situazione del preparatore in un allenamento (solo se previsto)
export function situazionePreparatore(p: Preparatore, persone: PersonaPreparatore[] = []) {
  const daAssenza = persone.length > 0 && persone.every((x) => x.assenza);
  const assente = p.presenza === "si" && (p.assente === true || daAssenza);
  const sostituto = assente ? (p.sostituto ?? persone.find((x) => x.assenza?.sostituto)?.assenza?.sostituto ?? null) : null;
  const presenti = persone.filter((x) => !x.assenza);
  return {
    previsto: p.presenza === "si",
    assente,
    sostituto,
    // nome di chi c'è (o di chi manca)
    chi: (assente ? persone : presenti).map((x) => x.nome).join(", ") || null,
  };
}
