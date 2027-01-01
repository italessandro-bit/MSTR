// Disegni liberi sul campo (zone e frecce). Il campo è verticale e la
// squadra descritta attacca verso l'alto. Coordinate in percentuale.
// Le zone si dipingono su una griglia fine (8 x 12 caselle, circa 8 metri),
// senza nomi preimpostati: è chi disegna a dire cosa significano.
export const COLONNE = 8;
export const RIGHE = 12;
export const CELLE = COLONNE * RIGHE;

export type Punto = { x: number; y: number };
export type StileFreccia = "passaggio" | "movimento" | "conduzione";
export type Disegno =
  | { tipo: "zona"; celle: number[]; testo: string; colore: number }
  | { tipo: "freccia"; stile: StileFreccia; da: Punto; a: Punto; testo: string; colore: number };

export const STILI_FRECCIA: { id: StileFreccia; nome: string; aiuto: string }[] = [
  { id: "passaggio", nome: "Passaggio", aiuto: "linea continua" },
  { id: "movimento", nome: "Movimento", aiuto: "tratteggio: il giocatore senza palla" },
  { id: "conduzione", nome: "Conduzione", aiuto: "ondulata: palla al piede" },
];

// Colori dei disegni (esadecimali per l'SVG)
export const COLORI_DISEGNO = ["#facc15", "#38bdf8", "#f43f5e", "#a78bfa", "#a3e635", "#fb923c"];

export const MAX_DISEGNI = 20;

export function cellaDi(p: Punto): number {
  const c = Math.min(COLONNE - 1, Math.max(0, Math.floor((p.x / 100) * COLONNE)));
  const r = Math.min(RIGHE - 1, Math.max(0, Math.floor((p.y / 100) * RIGHE)));
  return r * COLONNE + c;
}

// Centro (in percentuale) di un gruppo di celle, per il numero del disegno
export function centroCelle(celle: number[]): Punto {
  if (!celle.length) return { x: 50, y: 50 };
  const xs = celle.map((c) => ((c % COLONNE) + 0.5) * (100 / COLONNE));
  const ys = celle.map((c) => (Math.floor(c / COLONNE) + 0.5) * (100 / RIGHE));
  return { x: xs.reduce((a, b) => a + b) / xs.length, y: ys.reduce((a, b) => a + b) / ys.length };
}

const num = (v: unknown, def = 50) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n * 10) / 10)) : def;
};
const punto = (v: unknown): Punto => {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { x: num(o.x), y: num(o.y) };
};

export function leggiDisegni(v: unknown): Disegno[] {
  if (!Array.isArray(v)) return [];
  const out: Disegno[] = [];
  for (const x of v) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const testo = typeof o.testo === "string" ? o.testo.slice(0, 300) : "";
    const colore = Math.min(COLORI_DISEGNO.length - 1, Math.max(0, Math.floor(Number(o.colore) || 0)));
    if (o.tipo === "zona") {
      const celle = Array.isArray(o.celle)
        ? [...new Set(o.celle.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < CELLE))].sort((a, b) => a - b)
        : [];
      if (celle.length) out.push({ tipo: "zona", celle, testo, colore });
    } else if (o.tipo === "freccia") {
      const stile = STILI_FRECCIA.some((s) => s.id === o.stile) ? (o.stile as StileFreccia) : "passaggio";
      out.push({ tipo: "freccia", stile, da: punto(o.da), a: punto(o.a), testo, colore });
    }
    if (out.length >= MAX_DISEGNI) break;
  }
  return out;
}
