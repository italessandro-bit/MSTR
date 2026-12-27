// Moduli di gioco con le posizioni sul campo.
// Coordinate in percentuale: x da sinistra (0) a destra (100),
// y dalla porta avversaria (0) alla nostra porta (100).

export type Posto = { sigla: string; x: number; y: number };
export type Modulo = { nome: string; posti: Posto[] };

const POR: Posto = { sigla: "POR", x: 50, y: 91 };

const difesa4: Posto[] = [
  { sigla: "TS", x: 14, y: 72 },
  { sigla: "DC", x: 38, y: 76 },
  { sigla: "DC", x: 62, y: 76 },
  { sigla: "TD", x: 86, y: 72 },
];
const difesa3: Posto[] = [
  { sigla: "DC", x: 26, y: 75 },
  { sigla: "DC", x: 50, y: 78 },
  { sigla: "DC", x: 74, y: 75 },
];
const punte2: Posto[] = [
  { sigla: "AT", x: 38, y: 20 },
  { sigla: "AT", x: 62, y: 20 },
];
const tridente: Posto[] = [
  { sigla: "AS", x: 18, y: 26 },
  { sigla: "AT", x: 50, y: 17 },
  { sigla: "AD", x: 82, y: 26 },
];

export const MODULI: Record<number, Modulo[]> = {
  11: [
    {
      nome: "4-4-2",
      posti: [
        POR,
        ...difesa4,
        { sigla: "ES", x: 14, y: 47 },
        { sigla: "CC", x: 38, y: 51 },
        { sigla: "CC", x: 62, y: 51 },
        { sigla: "ED", x: 86, y: 47 },
        ...punte2,
      ],
    },
    {
      nome: "4-3-3",
      posti: [
        POR,
        ...difesa4,
        { sigla: "CC", x: 28, y: 50 },
        { sigla: "CDC", x: 50, y: 57 },
        { sigla: "CC", x: 72, y: 50 },
        ...tridente,
      ],
    },
    {
      nome: "4-2-3-1",
      posti: [
        POR,
        ...difesa4,
        { sigla: "CDC", x: 37, y: 58 },
        { sigla: "CDC", x: 63, y: 58 },
        { sigla: "AS", x: 17, y: 36 },
        { sigla: "COC", x: 50, y: 38 },
        { sigla: "AD", x: 83, y: 36 },
        { sigla: "AT", x: 50, y: 17 },
      ],
    },
    {
      nome: "4-3-1-2",
      posti: [
        POR,
        ...difesa4,
        { sigla: "CC", x: 27, y: 55 },
        { sigla: "CDC", x: 50, y: 60 },
        { sigla: "CC", x: 73, y: 55 },
        { sigla: "COC", x: 50, y: 37 },
        ...punte2,
      ],
    },
    {
      nome: "4-4-1-1",
      posti: [
        POR,
        ...difesa4,
        { sigla: "ES", x: 14, y: 49 },
        { sigla: "CC", x: 38, y: 53 },
        { sigla: "CC", x: 62, y: 53 },
        { sigla: "ED", x: 86, y: 49 },
        { sigla: "SP", x: 50, y: 32 },
        { sigla: "AT", x: 50, y: 17 },
      ],
    },
    {
      nome: "4-1-4-1",
      posti: [
        POR,
        ...difesa4,
        { sigla: "CDC", x: 50, y: 61 },
        { sigla: "ES", x: 14, y: 44 },
        { sigla: "CC", x: 37, y: 46 },
        { sigla: "CC", x: 63, y: 46 },
        { sigla: "ED", x: 86, y: 44 },
        { sigla: "AT", x: 50, y: 17 },
      ],
    },
    {
      nome: "4-3-2-1",
      posti: [
        POR,
        ...difesa4,
        { sigla: "CC", x: 26, y: 55 },
        { sigla: "CDC", x: 50, y: 60 },
        { sigla: "CC", x: 74, y: 55 },
        { sigla: "COC", x: 34, y: 35 },
        { sigla: "COC", x: 66, y: 35 },
        { sigla: "AT", x: 50, y: 17 },
      ],
    },
    {
      nome: "4-5-1",
      posti: [
        POR,
        ...difesa4,
        { sigla: "ES", x: 12, y: 45 },
        { sigla: "CC", x: 32, y: 50 },
        { sigla: "CDC", x: 50, y: 56 },
        { sigla: "CC", x: 68, y: 50 },
        { sigla: "ED", x: 88, y: 45 },
        { sigla: "AT", x: 50, y: 18 },
      ],
    },
    {
      nome: "3-5-2",
      posti: [
        POR,
        ...difesa3,
        { sigla: "ES", x: 11, y: 48 },
        { sigla: "CC", x: 31, y: 52 },
        { sigla: "CDC", x: 50, y: 59 },
        { sigla: "CC", x: 69, y: 52 },
        { sigla: "ED", x: 89, y: 48 },
        ...punte2,
      ],
    },
    {
      nome: "3-4-3",
      posti: [
        POR,
        ...difesa3,
        { sigla: "ES", x: 13, y: 50 },
        { sigla: "CC", x: 38, y: 53 },
        { sigla: "CC", x: 62, y: 53 },
        { sigla: "ED", x: 87, y: 50 },
        ...tridente,
      ],
    },
    {
      nome: "3-4-1-2",
      posti: [
        POR,
        ...difesa3,
        { sigla: "ES", x: 12, y: 50 },
        { sigla: "CC", x: 38, y: 54 },
        { sigla: "CC", x: 62, y: 54 },
        { sigla: "ED", x: 88, y: 50 },
        { sigla: "COC", x: 50, y: 36 },
        ...punte2,
      ],
    },
    {
      nome: "3-4-2-1",
      posti: [
        POR,
        ...difesa3,
        { sigla: "ES", x: 12, y: 51 },
        { sigla: "CC", x: 38, y: 55 },
        { sigla: "CC", x: 62, y: 55 },
        { sigla: "ED", x: 88, y: 51 },
        { sigla: "COC", x: 34, y: 34 },
        { sigla: "COC", x: 66, y: 34 },
        { sigla: "AT", x: 50, y: 17 },
      ],
    },
    {
      nome: "5-3-2",
      posti: [
        POR,
        { sigla: "TSA", x: 9, y: 64 },
        ...difesa3,
        { sigla: "TDA", x: 91, y: 64 },
        { sigla: "CC", x: 28, y: 48 },
        { sigla: "CDC", x: 50, y: 54 },
        { sigla: "CC", x: 72, y: 48 },
        ...punte2,
      ],
    },
    {
      nome: "5-4-1",
      posti: [
        POR,
        { sigla: "TSA", x: 9, y: 64 },
        ...difesa3,
        { sigla: "TDA", x: 91, y: 64 },
        { sigla: "ES", x: 14, y: 46 },
        { sigla: "CC", x: 38, y: 49 },
        { sigla: "CC", x: 62, y: 49 },
        { sigla: "ED", x: 86, y: 46 },
        { sigla: "AT", x: 50, y: 18 },
      ],
    },
  ],
  9: [
    {
      nome: "3-3-2",
      posti: [
        POR,
        ...difesa3,
        { sigla: "ES", x: 18, y: 49 },
        { sigla: "CC", x: 50, y: 52 },
        { sigla: "ED", x: 82, y: 49 },
        ...punte2,
      ],
    },
    {
      nome: "3-2-3",
      posti: [
        POR,
        ...difesa3,
        { sigla: "CC", x: 35, y: 53 },
        { sigla: "CC", x: 65, y: 53 },
        ...tridente,
      ],
    },
    {
      nome: "4-3-1",
      posti: [
        POR,
        ...difesa4,
        { sigla: "CC", x: 24, y: 48 },
        { sigla: "CC", x: 50, y: 51 },
        { sigla: "CC", x: 76, y: 48 },
        { sigla: "AT", x: 50, y: 20 },
      ],
    },
    {
      nome: "3-4-1",
      posti: [
        POR,
        ...difesa3,
        { sigla: "ES", x: 14, y: 50 },
        { sigla: "CC", x: 38, y: 53 },
        { sigla: "CC", x: 62, y: 53 },
        { sigla: "ED", x: 86, y: 50 },
        { sigla: "AT", x: 50, y: 20 },
      ],
    },
    {
      nome: "4-2-2",
      posti: [POR, ...difesa4, { sigla: "CC", x: 35, y: 51 }, { sigla: "CC", x: 65, y: 51 }, ...punte2],
    },
  ],
  7: [
    {
      nome: "2-3-1",
      posti: [
        POR,
        { sigla: "DC", x: 32, y: 73 },
        { sigla: "DC", x: 68, y: 73 },
        { sigla: "ES", x: 17, y: 48 },
        { sigla: "CC", x: 50, y: 51 },
        { sigla: "ED", x: 83, y: 48 },
        { sigla: "AT", x: 50, y: 20 },
      ],
    },
    {
      nome: "3-2-1",
      posti: [
        POR,
        ...difesa3,
        { sigla: "CC", x: 35, y: 49 },
        { sigla: "CC", x: 65, y: 49 },
        { sigla: "AT", x: 50, y: 20 },
      ],
    },
    {
      nome: "3-1-2",
      posti: [POR, ...difesa3, { sigla: "CC", x: 50, y: 51 }, ...punte2],
    },
    {
      nome: "2-2-2",
      posti: [
        POR,
        { sigla: "DC", x: 32, y: 73 },
        { sigla: "DC", x: 68, y: 73 },
        { sigla: "CC", x: 32, y: 50 },
        { sigla: "CC", x: 68, y: 50 },
        { sigla: "AT", x: 35, y: 22 },
        { sigla: "AT", x: 65, y: 22 },
      ],
    },
  ],
  5: [
    {
      nome: "2-2",
      posti: [
        POR,
        { sigla: "DC", x: 30, y: 68 },
        { sigla: "DC", x: 70, y: 68 },
        { sigla: "AT", x: 30, y: 30 },
        { sigla: "AT", x: 70, y: 30 },
      ],
    },
    {
      nome: "1-2-1",
      posti: [
        POR,
        { sigla: "DC", x: 50, y: 70 },
        { sigla: "ES", x: 20, y: 48 },
        { sigla: "ED", x: 80, y: 48 },
        { sigla: "AT", x: 50, y: 22 },
      ],
    },
  ],
};

// Per i formati senza moduli predefiniti: portiere più file da massimo 4.
function moduloGenerico(giocatori: number): Modulo {
  const altri = Math.max(0, giocatori - 1);
  const file = Math.max(1, Math.ceil(altri / 4));
  const posti: Posto[] = [POR];
  let rimasti = altri;
  for (let f = 0; f < file; f++) {
    const inFila = Math.ceil(rimasti / (file - f));
    const y = file === 1 ? 50 : 74 - (f * 52) / (file - 1);
    for (let i = 0; i < inFila; i++) {
      posti.push({ sigla: "", x: Math.round(((i + 1) * 100) / (inFila + 1)), y: Math.round(y) });
    }
    rimasti -= inFila;
  }
  return { nome: `${giocatori} giocatori`, posti };
}

export function moduliPer(giocatori: number): Modulo[] {
  return MODULI[giocatori] ?? [moduloGenerico(giocatori)];
}

// Tutte le posizioni possibili, per costruire un modulo libero da zero.
export const GRIGLIA_LIBERA: Posto[] = [
  { sigla: "POR", x: 50, y: 91 },
  // difesa
  { sigla: "TS", x: 11, y: 73 },
  { sigla: "DC", x: 31, y: 77 },
  { sigla: "DC", x: 50, y: 78 },
  { sigla: "DC", x: 69, y: 77 },
  { sigla: "TD", x: 89, y: 73 },
  { sigla: "TSA", x: 9, y: 59 },
  { sigla: "TDA", x: 91, y: 59 },
  // centrocampo difensivo
  { sigla: "CDC", x: 31, y: 62 },
  { sigla: "CDC", x: 50, y: 63 },
  { sigla: "CDC", x: 69, y: 62 },
  // centrocampo
  { sigla: "ES", x: 11, y: 46 },
  { sigla: "CC", x: 31, y: 50 },
  { sigla: "CC", x: 50, y: 49 },
  { sigla: "CC", x: 69, y: 50 },
  { sigla: "ED", x: 89, y: 46 },
  // trequarti
  { sigla: "COC", x: 31, y: 36 },
  { sigla: "COC", x: 50, y: 37 },
  { sigla: "COC", x: 69, y: 36 },
  // attacco
  { sigla: "AS", x: 13, y: 27 },
  { sigla: "SP", x: 50, y: 26 },
  { sigla: "AD", x: 87, y: 27 },
  { sigla: "AT", x: 31, y: 17 },
  { sigla: "AT", x: 50, y: 15 },
  { sigla: "AT", x: 69, y: 17 },
];

const LINEA: Record<string, "D" | "C" | "A"> = {
  TS: "D", DC: "D", TD: "D", TSA: "D", TDA: "D",
  CDC: "C", ES: "C", CC: "C", ED: "C", COC: "C",
  AS: "A", SP: "A", AD: "A", AT: "A",
};

// Nome del modulo ricavato dai giocatori messi in campo (es. "4-3-3").
export function nomeModuloLibero(sigle: string[]): string {
  const conta = { D: 0, C: 0, A: 0 };
  for (const s of sigle) {
    const linea = LINEA[s];
    if (linea) conta[linea] += 1;
  }
  return [conta.D, conta.C, conta.A].join("-");
}

type ConSigla = { sigla: string; x: number; y: number; persona_id: string | null };

// Sposta i giocatori già schierati su una nuova serie di posti, cercando
// per ciascuno il posto libero più vicino con la stessa sigla (o il più vicino).
export function ricollocaGiocatori<T extends ConSigla>(da: T[], verso: Posto[]): (Posto & { persona_id: string | null })[] {
  const risultato = verso.map((p) => ({ ...p, persona_id: null as string | null }));
  const pieni = da.filter((p) => p.persona_id);
  const distanza = (a: { x: number; y: number }, b: { x: number; y: number }) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  for (const g of pieni) {
    const liberi = risultato.map((p, i) => ({ p, i })).filter(({ p }) => !p.persona_id);
    if (liberi.length === 0) break;
    const stessi = liberi.filter(({ p }) => p.sigla === g.sigla);
    const candidati = stessi.length > 0 ? stessi : liberi;
    candidati.sort((a, b) => distanza(a.p, g) - distanza(b.p, g));
    risultato[candidati[0].i].persona_id = g.persona_id;
  }
  return risultato;
}
