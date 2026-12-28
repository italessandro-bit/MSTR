// Unico punto in cui sono scritti i colori di MSTR (vedi docs/LINEE-GUIDA-GRAFICHE.md, sezione 2).
// Il club sceglie solo colore principale e secondario; tutto il resto è calcolato qui.
// Le schermate non usano mai codici colore: usano i nomi del tema (bg-accento, text-testo-2, …)
// definiti in src/app/globals.css, che leggono le variabili prodotte da variabiliTema().

export type ColoriClub = { principale: string; secondario: string };

// Neutri fissi
const SFONDO = "#FFFFFF";
const TESTO = "#101012";
const TESTO_2 = "#66666C";
const LINEA = "#DCDCE0";

// Testo sopra un colore: bianco oppure quasi nero
const BIANCO = "#FFFFFF";
const QUASI_NERO = "#111111";
const NERO = "#000000";

// Segnali (solo per il loro significato, sempre con parola o icona)
const GIALLO = "#FFCC00"; // solo cartellino giallo
const ROSSO = "#B91C1C"; // cartellino rosso, errori, eliminazioni

// Club non ancora configurato
const NON_CONFIGURATO = { testata: "#101012", accento: "#1F3BE0" };

// ---------- calcoli sui colori ----------

type Rgb = [number, number, number];

/** Riconosce un codice colore "#RGB" o "#RRGGBB" e lo restituisce come "#RRGGBB" maiuscolo. */
export function normalizzaColore(valore: string | null | undefined): string | null {
  const v = (valore ?? "").trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(v)) {
    return `#${v.split("").map((c) => c + c).join("")}`.toUpperCase();
  }
  if (/^[0-9a-f]{6}$/i.test(v)) return `#${v}`.toUpperCase();
  return null;
}

function rgb(colore: string): Rgb {
  const h = normalizzaColore(colore) ?? NERO;
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
}

function esadecimale([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** Luminanza relativa secondo WCAG 2. */
function luminanza(colore: string): number {
  const [r, g, b] = rgb(colore).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapporto di contrasto WCAG tra due colori (da 1 a 21). */
export function contrasto(a: string, b: string): number {
  const [chiaro, scuro] = [luminanza(a), luminanza(b)].sort((x, y) => y - x);
  return (chiaro + 0.05) / (scuro + 0.05);
}

/** Mescola: `quota` (0–1) del primo colore, il resto del secondo. */
function mescola(a: string, b: string, quota: number): string {
  const ca = rgb(a);
  const cb = rgb(b);
  return esadecimale([0, 1, 2].map((i) => ca[i] * quota + cb[i] * (1 - quota)) as Rgb);
}

/** Bianco o quasi nero, quello che si legge meglio sopra il colore dato. */
function testoSopra(fondo: string): string {
  return contrasto(BIANCO, fondo) >= contrasto(QUASI_NERO, fondo) ? BIANCO : QUASI_NERO;
}

/** Scurisce il colore finché raggiunge il contrasto richiesto sul bianco. */
function scurisciFino(colore: string, minimo: number): string {
  let risultato = colore;
  for (let nero = 0.05; contrasto(risultato, SFONDO) < minimo && nero <= 1; nero += 0.05) {
    risultato = mescola(NERO, colore, nero);
  }
  return risultato;
}

// ---------- tema ----------

export type Tema = {
  sfondo: string;
  testo: string;
  "testo-2": string;
  linea: string;
  /** Pulsante principale, numeri, collegamenti, selezioni (testi grandi e componenti). */
  accento: string;
  /** Accento per il testo piccolo: almeno 4,5:1 sul bianco. */
  "accento-testo": string;
  "su-accento": string;
  testata: string;
  "su-testata": string;
  /** Fascia o filetto della testata: colore secondario. */
  filetto: string;
  /** Barra in basso e secondo pulsante forte. */
  barra: string;
  "su-barra": string;
  "barra-attiva": string;
  /** Pulsanti secondari: 14% di accento. */
  tenue: string;
  /** Fondo del campo: 8% di accento. */
  campo: string;
  "linee-campo": string;
  maglia: string;
  "su-maglia": string;
  /** Contorno delle maglie: scuro se la maglia si confonde con il campo, altrimenti uguale alla maglia. */
  "bordo-maglia": string;
  /** Barra obliqua del blocco "prossima attività". */
  segno: string;
  giallo: string;
  rosso: string;
};

/** Calcola tutti i colori dell'app a partire dai due colori del club (o dai colori MSTR se mancano). */
export function calcolaTema(club: Partial<ColoriClub> | null | undefined): Tema {
  const principale = normalizzaColore(club?.principale);
  const secondario = normalizzaColore(club?.secondario);
  const configurato = principale !== null && secondario !== null;

  let accento: string;
  let testata: string;
  let filetto: string;
  let barra: string;
  let maglia: string;

  if (configurato) {
    accento =
      contrasto(principale, SFONDO) >= 3
        ? principale
        : contrasto(secondario, SFONDO) >= 3
          ? secondario
          : TESTO;
    testata = principale;
    filetto = secondario;
    const piuScuro = luminanza(principale) <= luminanza(secondario) ? principale : secondario;
    barra = mescola(NERO, piuScuro, 0.35);
    maglia = principale;
  } else {
    accento = NON_CONFIGURATO.accento;
    testata = NON_CONFIGURATO.testata;
    filetto = NON_CONFIGURATO.accento;
    barra = NON_CONFIGURATO.testata;
    maglia = NON_CONFIGURATO.accento;
  }

  const coloreAttivo = configurato ? principale : NON_CONFIGURATO.accento;
  const campo = mescola(accento, SFONDO, 0.08);
  const segnoClub = configurato ? secondario : accento;

  return {
    sfondo: SFONDO,
    testo: TESTO,
    "testo-2": TESTO_2,
    linea: LINEA,
    accento,
    "accento-testo": scurisciFino(accento, 4.5),
    "su-accento": testoSopra(accento),
    testata,
    "su-testata": testoSopra(testata),
    filetto,
    barra,
    "su-barra": BIANCO,
    "barra-attiva": contrasto(coloreAttivo, barra) >= 1.6 ? coloreAttivo : BIANCO,
    tenue: mescola(accento, SFONDO, 0.14),
    campo,
    "linee-campo": BIANCO,
    maglia,
    "su-maglia": testoSopra(maglia),
    "bordo-maglia": contrasto(maglia, campo) >= 3 ? maglia : TESTO,
    segno: contrasto(segnoClub, SFONDO) >= 3 ? segnoClub : accento,
    giallo: GIALLO,
    rosso: ROSSO,
  };
}

/** Variabili CSS del tema, da mettere nello `style` di un elemento contenitore. */
export function variabiliTema(club?: Partial<ColoriClub> | null): Record<string, string> {
  const tema = calcolaTema(club);
  return Object.fromEntries(Object.entries(tema).map(([nome, valore]) => [`--mstr-${nome}`, valore]));
}
