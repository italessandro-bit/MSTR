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
