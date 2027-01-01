import { formatoDi } from "@/lib/disegno-campo";
import { arrotonda, leggiRettangolo, type Misure, type Rettangolo } from "@/lib/seduta";

// Configurazioni di un campo: come si divide per gli allenamenti o per le
// partite. Ogni parte ha un'area sul campo (metri) e, per le partite, il
// formato e l'orientamento (verticale = porte sui lati corti del campo,
// orizzontale = porte sui lati lunghi).
export type Uso = "allenamento" | "partita";
export type Orientamento = "verticale" | "orizzontale";
export type Parte = { nome: string; area: Rettangolo; formato: number | null; orientamento: Orientamento };
export type Configurazione = { id?: string; nome: string; uso: Uso; parti: Parte[] };

export const MAX_PARTI = 8;
export const NOMI_USO: Record<Uso, string> = { allenamento: "Allenamenti", partita: "Partite" };
export const COLORI_PARTI = ["#facc15", "#38bdf8", "#f472b6", "#a3e635", "#fb923c", "#c084fc", "#2dd4bf", "#f87171"];

// Misure tipiche dei campi ridotti (lunghezza × larghezza)
export const MISURE_FORMATO: Record<number, { l: number; w: number }> = {
  5: { l: 40, w: 25 },
  7: { l: 60, w: 40 },
  9: { l: 72, w: 50 },
  11: { l: 105, w: 68 },
};

export function leggiParti(v: unknown, m: Misure): Parte[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, MAX_PARTI).flatMap((x, i) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const area = leggiRettangolo(o.area, m);
    if (!area) return [];
    const f = Number(o.formato);
    return [
      {
        nome: typeof o.nome === "string" && o.nome.trim() ? o.nome.trim().slice(0, 40) : `Parte ${i + 1}`,
        area: arrotonda(area, m),
        formato: Number.isInteger(f) && f >= 3 && f <= 11 ? f : null,
        orientamento: o.orientamento === "orizzontale" ? "orizzontale" : "verticale",
      } satisfies Parte,
    ];
  });
}

export function leggiConfigurazione(v: { id?: string; nome: string; uso: string; parti: unknown }, m: Misure): Configurazione {
  return { id: v.id, nome: v.nome, uso: v.uso === "partita" ? "partita" : "allenamento", parti: leggiParti(v.parti, m) };
}

// Rettangolo di un campo ridotto centrato in un riquadro, se ci sta
function centrato(dentro: Rettangolo, lungo: number, corto: number, o: Orientamento): Rettangolo | null {
  const w = o === "verticale" ? corto : lungo;
  const h = o === "verticale" ? lungo : corto;
  if (w > dentro.w + 0.5 || h > dentro.h + 0.5) return null;
  return { x: dentro.x + (dentro.w - w) / 2, y: dentro.y + (dentro.h - h) / 2, w, h };
}

// Campo ridotto il più grande possibile (fino alle misure tipiche) nel riquadro
function ridotto(dentro: Rettangolo, formato: number, o: Orientamento, margine = 2): Rettangolo | null {
  const t = MISURE_FORMATO[formato];
  const spazioLungo = (o === "verticale" ? dentro.h : dentro.w) - margine * 2;
  const spazioCorto = (o === "verticale" ? dentro.w : dentro.h) - margine * 2;
  const lungo = Math.min(t.l, spazioLungo);
  const corto = Math.min(t.w, spazioCorto);
  // troppo piccolo rispetto alle misure tipiche: non è un campo di quel formato
  if (lungo < t.l * 0.6 || corto < t.w * 0.6 || lungo < corto) return null;
  return centrato(dentro, lungo, corto, o);
}

// Configurazioni tipiche per un campo, in base alle sue misure e al formato
export function modelliConfigurazione(m: Misure): Configurazione[] {
  const W = m.larghezza;
  const L = m.lunghezza;
  const formato = formatoDi(m.formato, L);
  const tutto = { x: 0, y: 0, w: W, h: L };
  const alto = { x: 0, y: 0, w: W, h: L / 2 };
  const basso = { x: 0, y: L / 2, w: W, h: L / 2 };
  const p = (nome: string, area: Rettangolo, f: number | null = null, o: Orientamento = "verticale"): Parte => ({
    nome,
    area: arrotonda(area, m),
    formato: f,
    orientamento: o,
  });
  const out: Configurazione[] = [
    { nome: "Due metà campo", uso: "allenamento", parti: [p("Metà alta", alto), p("Metà bassa", basso)] },
    {
      nome: "Tre terzi",
      uso: "allenamento",
      parti: [0, 1, 2].map((i) => p(["Terzo alto", "Terzo centrale", "Terzo basso"][i], { x: 0, y: (L / 3) * i, w: W, h: L / 3 })),
    },
    {
      nome: "Quattro quarti",
      uso: "allenamento",
      parti: [
        p("Quarto alto sinistro", { x: 0, y: 0, w: W / 2, h: L / 2 }),
        p("Quarto alto destro", { x: W / 2, y: 0, w: W / 2, h: L / 2 }),
        p("Quarto basso sinistro", { x: 0, y: L / 2, w: W / 2, h: L / 2 }),
        p("Quarto basso destro", { x: W / 2, y: L / 2, w: W / 2, h: L / 2 }),
      ],
    },
    { nome: `Campo intero a ${formato}`, uso: "partita", parti: [p("Campo intero", tutto, formato)] },
  ];
  // Campi ridotti dentro il campo
  const aggiungi = (nome: string, parti: (Parte | null)[]) => {
    if (parti.every((x): x is Parte => x !== null)) out.push({ nome, uso: "partita", parti });
  };
  const rid = (nome: string, dentro: Rettangolo, f: number, o: Orientamento) => {
    const r = ridotto(dentro, f, o);
    return r ? p(nome, r, f, o) : null;
  };
  if (formato > 9) aggiungi("Un campo a 9 in verticale", [rid("Campo a 9", tutto, 9, "verticale")]);
  if (formato > 7) {
    aggiungi("Due campi a 7 in orizzontale", [rid("Campo a 7 alto", alto, 7, "orizzontale"), rid("Campo a 7 basso", basso, 7, "orizzontale")]);
    aggiungi("Un campo a 7 in verticale", [rid("Campo a 7", tutto, 7, "verticale")]);
  }
  if (formato > 5) {
    aggiungi("Due campi a 5 in orizzontale", [rid("Campo a 5 alto", alto, 5, "orizzontale"), rid("Campo a 5 basso", basso, 5, "orizzontale")]);
  }
  return out;
}
