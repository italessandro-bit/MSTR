// Seduta di allenamento: fasi, esercizi disegnati sul campo, organizzazione
// dei gruppi. Le coordinate sono in metri sul campo intero: x sulla
// larghezza (0 = sinistra), y sulla lunghezza (0 = porta in alto).

import {
  aspettoAutomatico,
  formatoDi,
  leggiAspetto,
  leggiColore,
  leggiFondo,
  leggiLinee,
  lineeAutomatiche,
  segnatureDelCampo,
  type Aspetto,
  type Fondo,
  type TipoLinee,
} from "@/lib/disegno-campo";

// Oltre a lunghezza e larghezza, il resto serve solo a disegnare il campo:
// fondo, formato, tipo di linee, aspetto del fondo, cosa c'è attorno
export type LatoCampo = "alto" | "basso" | "sinistra" | "destra";
export type Confini = Partial<Record<LatoCampo, string>>;
export type Misure = {
  lunghezza: number;
  larghezza: number;
  fondo?: Fondo | null;
  formato?: number | null;
  linee?: TipoLinee | null;
  aspetto?: Aspetto | null;
  colore?: string | null; // colore del fondo indoor (vuoto = parquet)
  confini?: Confini | null;
  zone?: { nome: string; r: Rettangolo }[]; // parti delle configurazioni per gli allenamenti
  configurazioni?: ConfigurazioneDelCampo[];
};

// Configurazioni salvate del campo (vedi lib/configurazioni)
export type ConfigurazioneDelCampo = {
  id: string;
  nome: string;
  uso: "allenamento" | "partita";
  parti: { nome: string; area: Rettangolo; formato: number | null; orientamento: "verticale" | "orizzontale" }[];
};

// Linee e aspetto effettivi (scelti o automatici)
export const lineeDi = (m: Misure): TipoLinee => m.linee ?? lineeAutomatiche(formatoDi(m.formato, m.lunghezza));
export const aspettoDi = (m: Misure): Aspetto => m.aspetto ?? aspettoAutomatico(m.fondo);

export const LATI_CAMPO: { id: LatoCampo; nome: string }[] = [
  { id: "alto", nome: "Dietro la porta in alto" },
  { id: "basso", nome: "Dietro la porta in basso" },
  { id: "sinistra", nome: "Lato lungo a sinistra" },
  { id: "destra", nome: "Lato lungo a destra" },
];

export function leggiConfini(v: unknown): Confini | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const c: Confini = {};
  for (const l of LATI_CAMPO) {
    const t = typeof o[l.id] === "string" ? (o[l.id] as string).trim().slice(0, 60) : "";
    if (t) c[l.id] = t;
  }
  return Object.keys(c).length ? c : null;
}
export type Rettangolo = { x: number; y: number; w: number; h: number };

// Misure tipiche quando il campo non le ha (per formato di gioco)
export function misureDefault(formato: number | null | undefined): Misure {
  if (!formato || formato >= 11) return { lunghezza: 105, larghezza: 68 };
  if (formato >= 9) return { lunghezza: 72, larghezza: 50 };
  if (formato >= 7) return { lunghezza: 60, larghezza: 40 };
  return { lunghezza: 40, larghezza: 25 };
}

export function misureCampo(
  c: {
    lunghezza_m?: number | null;
    larghezza_m?: number | null;
    formato_massimo?: number | null;
    fondo?: string | null;
    linee?: string | null;
    aspetto?: string | null;
    colore?: string | null;
    confini?: unknown;
    configurazione_campo?: { id?: string; nome: string; uso: string; parti: unknown; ordine?: number; archiviato_il?: string | null }[] | null;
  } | null,
): Misure {
  const d = misureDefault(c?.formato_massimo);
  return {
    lunghezza: Number(c?.lunghezza_m) || d.lunghezza,
    larghezza: Number(c?.larghezza_m) || d.larghezza,
    fondo: leggiFondo(c?.fondo),
    formato: c?.formato_massimo ?? null,
    linee: leggiLinee(c?.linee),
    aspetto: leggiAspetto(c?.aspetto),
    colore: leggiColore(c?.colore),
    confini: leggiConfini(c?.confini),
    ...configurazioniDelCampo(c?.configurazione_campo, Number(c?.lunghezza_m) || d.lunghezza, Number(c?.larghezza_m) || d.larghezza),
  };
}

// Configurazioni del campo e, come porzioni pronte, le parti di quelle
// per gli allenamenti
function configurazioniDelCampo(
  v: { id?: string; nome: string; uso: string; parti: unknown; ordine?: number; archiviato_il?: string | null }[] | null | undefined,
  lunghezza: number,
  larghezza: number,
): { configurazioni?: ConfigurazioneDelCampo[]; zone?: { nome: string; r: Rettangolo }[] } {
  if (!Array.isArray(v)) return {};
  const m = { lunghezza, larghezza };
  const configurazioni: ConfigurazioneDelCampo[] = [...v]
    .filter((c) => !c.archiviato_il)
    .sort((a, b) => (a.uso === b.uso ? (a.ordine ?? 0) - (b.ordine ?? 0) : a.uso === "allenamento" ? -1 : 1))
    .map((c) => ({
      id: c.id ?? "",
      nome: c.nome,
      uso: c.uso === "partita" ? ("partita" as const) : ("allenamento" as const),
      parti: (Array.isArray(c.parti) ? c.parti : []).flatMap((x: unknown, i: number) => {
        const o = (x ?? {}) as Record<string, unknown>;
        const area = leggiRettangolo(o.area, m);
        const f = Number(o.formato);
        return area
          ? [
              {
                nome: typeof o.nome === "string" && o.nome.trim() ? o.nome : `Parte ${i + 1}`,
                area,
                formato: Number.isInteger(f) && f >= 3 && f <= 11 ? f : null,
                orientamento: o.orientamento === "orizzontale" ? ("orizzontale" as const) : ("verticale" as const),
              },
            ]
          : [];
      }),
    }))
    .filter((c) => c.parti.length);
  return {
    configurazioni,
    zone: configurazioni
      .filter((c) => c.uso === "allenamento")
      .flatMap((c) => c.parti.map((p) => ({ nome: `${c.nome} · ${p.nome}`, r: p.area })))
      .slice(0, 24),
  };
}

// Nome della parte scelta ("Tre terzi · Terzo alto"), se viene da una configurazione
export function nomeParte(m: Misure, configurazione: string | null | undefined, parte: number | null | undefined): string | null {
  const c = configurazione ? m.configurazioni?.find((x) => x.id === configurazione) : null;
  const p = c && parte !== null && parte !== undefined ? c.parti[parte] : null;
  return c && p ? `${c.nome} · ${p.nome}` : null;
}

// Porzioni di campo pronte; il resto si disegna a mano
export function porzioniPronte(m: Misure): { id: string; nome: string; r: Rettangolo }[] {
  const L = m.lunghezza;
  const W = m.larghezza;
  const grande = segnatureDelCampo(lineeDi(m), W, L).grande;
  const area = grande ? { w: Math.min(W, grande.w), h: Math.min(L / 2, grande.h) } : null;
  const intero = { id: "intero", nome: "Intero", r: { x: 0, y: 0, w: W, h: L } };
  const areaRigore = area ? [{ id: "area", nome: "Area di rigore", r: { x: (W - area.w) / 2, y: 0, w: area.w, h: area.h } }] : [];
  // il campo ha le sue configurazioni: si propongono quelle
  if (m.zone?.length) return [intero, ...m.zone.map((z, i) => ({ id: `conf${i}`, nome: z.nome, r: z.r })), ...areaRigore];
  return [
    intero,
    { id: "meta_alta", nome: "Metà (alta)", r: { x: 0, y: 0, w: W, h: L / 2 } },
    { id: "meta_bassa", nome: "Metà (bassa)", r: { x: 0, y: L / 2, w: W, h: L / 2 } },
    { id: "meta_sx", nome: "Metà (sinistra)", r: { x: 0, y: 0, w: W / 2, h: L } },
    { id: "meta_dx", nome: "Metà (destra)", r: { x: W / 2, y: 0, w: W / 2, h: L } },
    { id: "terzo", nome: "Terzo centrale", r: { x: 0, y: L / 3, w: W, h: L / 3 } },
    { id: "quarto", nome: "Un quarto", r: { x: 0, y: 0, w: W / 2, h: L / 2 } },
    ...areaRigore,
  ];
}

export function arrotonda(r: Rettangolo, m: Misure): Rettangolo {
  const x = Math.max(0, Math.min(m.larghezza, Math.round(r.x)));
  const y = Math.max(0, Math.min(m.lunghezza, Math.round(r.y)));
  return {
    x,
    y,
    w: Math.max(1, Math.min(m.larghezza - x, Math.round(r.w))),
    h: Math.max(1, Math.min(m.lunghezza - y, Math.round(r.h))),
  };
}

export function misuraTesto(r: Rettangolo): string {
  const f = (n: number) => (Math.round(n * 10) / 10).toString().replace(".", ",");
  return `${f(r.w)} × ${f(r.h)} m`;
}

// --- elementi disegnati ---
export const COLORI_GIOCATORE = {
  rosso: "#ef4444",
  blu: "#2563eb",
  giallo: "#facc15",
  bianco: "#f8fafc",
  verde: "#16a34a",
} as const;
export type ColoreGiocatore = keyof typeof COLORI_GIOCATORE;
// Colori di coni, cinesini, paletti, ostacoli e aree (l'indice è salvato)
export const COLORI_ATTREZZO = ["#f97316", "#facc15", "#2563eb", "#ef4444", "#f8fafc", "#22c55e", "#ec4899", "#06b6d4", "#1e293b"];
export const NOMI_COLORI_ATTREZZO = ["Arancione", "Giallo", "Blu", "Rosso", "Bianco", "Verde", "Fucsia", "Azzurro", "Nero"];

export type Elemento = (
  | { t: "giocatore"; x: number; y: number; c: ColoreGiocatore; n?: string }
  | { t: "cono" | "cinesino" | "paletto" | "palla" | "ostacolo"; x: number; y: number; c?: number; r?: number }
  | { t: "porta" | "porticina"; x: number; y: number; r: number }
  | { t: "freccia"; s: "passaggio" | "movimento" | "conduzione" | "tiro"; x1: number; y1: number; x2: number; y2: number }
  | { t: "zona"; x: number; y: number; w: number; h: number; c?: number }
) & { g?: string }; // g: figura (fila, forma…) di cui l'elemento fa parte

export type TipoAttrezzo = "cono" | "cinesino" | "paletto" | "palla" | "ostacolo" | "porta" | "porticina";

export type Collegamento = { url: string; titolo: string };

// La fase è un blocco di tempo. Dentro ci sono N esercizi in contemporanea
// (in spazi diversi, ognuno col suo mister); ogni esercizio ha M stazioni
// (se più di una, i gruppi ruotano); ogni stazione ha il suo spazio, il suo
// disegno e si gioca tutti insieme o a squadre, con eventuali jolly.
export type Disegno = {
  campo: Misure; // misure del campo quando è stato disegnato
  area: Rettangolo | null; // spazio in cui si svolge
  elementi: Elemento[];
};
// Lavoro individuale, a piccoli gruppi (senza squadre) o a squadre
export type TipoLavoro = "individuale" | "gruppi" | "squadre";
export const TIPI_LAVORO: { id: TipoLavoro; nome: string; aiuto: string }[] = [
  { id: "individuale", nome: "Individuale", aiuto: "Ognuno per sé" },
  { id: "gruppi", nome: "Piccoli gruppi", aiuto: "Coppie, terzetti… senza squadre" },
  { id: "squadre", nome: "A squadre", aiuto: "Una o più squadre, con jolly" },
];
export type Stazione = Disegno & {
  titolo: string;
  tipo: TipoLavoro;
  perGruppo: number; // ragazzi per gruppo (lavoro a piccoli gruppi)
  squadre: number; // lavoro a squadre: quante (anche una)
  jolly: number;
  composizione: Gruppo[]; // chi è in ogni squadra (quando l'esercizio ha una stazione sola)
  jollyPersone: string[];
};
export type Esercizio = {
  titolo: string;
  descrizione: string;
  campo: Misure;
  mister: string[]; // chi segue il lavoro (mister o collaboratori)
  tipologia?: string; // tipologia dell'esercizio (lista della società)
  aspetti: string[]; // aspetti tecnici, tattici e fisici su cui si lavora
  link?: Collegamento[]; // siti, video
  immagini?: string[]; // percorsi nello storage (bucket "esercizi")
  libreria?: string; // esercizio della libreria da cui viene
  rotazione: number; // minuti per stazione, se ce n'è più di una
  persone: string[]; // ragazzi di questo esercizio (se nella fase ce n'è più d'uno)
  gruppi: Gruppo[]; // gruppi che ruotano tra le stazioni
  stazioni: Stazione[]; // almeno una
};

// Materiali e delimitazioni (lo spazio) / giocatori, movimenti e pallone
export const ELEMENTI_SPAZIO = ["cono", "cinesino", "paletto", "ostacolo", "porta", "porticina", "zona"] as const;
export const eDiSpazio = (e: Elemento) => (ELEMENTI_SPAZIO as readonly string[]).includes(e.t);

export const MAX_ESERCIZI = 6;
export const MAX_STAZIONI = 8;
export const MAX_SQUADRE = 6;
export const MAX_JOLLY = 6;
export const MAX_LINK = 6;
export const MAX_IMMAGINI = 8;

export function leggiLink(v: unknown): Collegamento[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, MAX_LINK).flatMap((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const url = typeof o.url === "string" ? o.url.trim().slice(0, 500) : "";
    if (!/^https?:\/\/[^\s]+$/i.test(url)) return [];
    return [{ url, titolo: typeof o.titolo === "string" ? o.titolo.trim().slice(0, 80) : "" }];
  });
}
export function leggiImmagini(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}\/[\w./-]{1,200}$/i.test(x) && !x.includes("..")).slice(0, MAX_IMMAGINI);
}

export type Gruppo = { nome: string; persone: string[] };
// Come si salvava una fase prima degli esercizi a stazioni (si converte in lettura)
type OrganizzazioneVecchia =
  | { tipo: "insieme" }
  | { tipo: "stazioni"; rotazione: number; ruotano: boolean; gruppi: Gruppo[] }
  | { tipo: "squadre"; numero: number; jolly: number; gruppi: Gruppo[]; jollyPersone: string[] };
// Cosa si salva oggi in fase_allenamento.organizzazione
export const ORGANIZZAZIONE_ATTUALE = { v: 2 } as const;

export const COLORI_SQUADRE = ["#ef4444", "#2563eb", "#facc15", "#16a34a", "#f97316", "#a855f7"];
export const NOMI_SQUADRE = ["Rossi", "Blu", "Gialli", "Verdi", "Arancioni", "Viola"];

// --- lettura sicura dal jsonb ---
const n = (v: unknown, min: number, max: number, def: number) => {
  const x = Number(v);
  return Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x * 10) / 10)) : def;
};
const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

function leggiMisure(v: unknown, def: Misure): Misure {
  const o = (v ?? {}) as Record<string, unknown>;
  return { lunghezza: n(o.lunghezza, 10, 130, def.lunghezza), larghezza: n(o.larghezza, 5, 100, def.larghezza) };
}

export function leggiRettangolo(v: unknown, m: Misure): Rettangolo | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const r = { x: n(o.x, 0, m.larghezza, 0), y: n(o.y, 0, m.lunghezza, 0), w: n(o.w, 0.5, m.larghezza, m.larghezza), h: n(o.h, 0.5, m.lunghezza, m.lunghezza) };
  return r;
}

// Rotazione a passi di 15 gradi, tra 0 e 345
const angolo = (v: unknown) => {
  const a = Math.round(Number(v) / 15) * 15;
  return Number.isFinite(a) ? ((a % 360) + 360) % 360 : 0;
};

function leggiElemento(v: unknown, m: Misure): Elemento | null {
  const e = leggiElementoBase(v, m);
  const g = (v as { g?: unknown } | null)?.g;
  if (e && typeof g === "string" && /^[a-z0-9]{1,12}$/.test(g)) e.g = g;
  return e;
}
function leggiElementoBase(v: unknown, m: Misure): Elemento | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const x = n(o.x, 0, m.larghezza, 0);
  const y = n(o.y, 0, m.lunghezza, 0);
  switch (o.t) {
    case "giocatore":
      return { t: "giocatore", x, y, c: (o.c as string) in COLORI_GIOCATORE ? (o.c as ColoreGiocatore) : "rosso", n: s(o.n, 3) || undefined };
    case "cono":
    case "cinesino":
    case "paletto":
    case "palla":
    case "ostacolo":
      return { t: o.t, x, y, c: n(o.c, 0, COLORI_ATTREZZO.length - 1, 0), ...(o.t === "ostacolo" ? { r: angolo(o.r) } : {}) };
    case "porta":
    case "porticina":
      return { t: o.t, x, y, r: angolo(o.r) };
    case "freccia":
      return {
        t: "freccia",
        s: ["passaggio", "movimento", "conduzione", "tiro"].includes(o.s as string) ? (o.s as "passaggio") : "passaggio",
        x1: n(o.x1, 0, m.larghezza, 0),
        y1: n(o.y1, 0, m.lunghezza, 0),
        x2: n(o.x2, 0, m.larghezza, 0),
        y2: n(o.y2, 0, m.lunghezza, 0),
      };
    case "zona":
      return { t: "zona", x, y, w: n(o.w, 0.5, m.larghezza, 5), h: n(o.h, 0.5, m.lunghezza, 5), c: n(o.c, 0, COLORI_ATTREZZO.length - 1, 0) };
  }
  return null;
}

export function stazioneVuota(m: Misure, area: Rettangolo | null = null): Stazione {
  return { titolo: "", campo: m, area, elementi: [], tipo: "individuale", perGruppo: 2, squadre: 2, jolly: 0, composizione: [], jollyPersone: [] };
}
export function esercizioVuoto(m: Misure, area: Rettangolo | null = null): Esercizio {
  return { titolo: "", descrizione: "", campo: m, mister: [], aspetti: [], link: [], immagini: [], rotazione: 8, persone: [], gruppi: [], stazioni: [stazioneVuota(m, area)] };
}

export function leggiEsercizi(v: unknown, def: Misure): Esercizio[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, MAX_ESERCIZI).map((x) => leggiEsercizio(x, def));
}

const uuid = (v: unknown) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const idPersone = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((p): p is string => typeof p === "string").slice(0, max) : []);

function leggiDisegno(o: Record<string, unknown>, def: Misure): Disegno {
  const campo = { ...def, ...leggiMisure(o.campo, def) };
  return {
    campo,
    area: leggiRettangolo(o.area, campo),
    elementi: Array.isArray(o.elementi)
      ? o.elementi.slice(0, 120).map((e) => leggiElemento(e, campo)).filter((e): e is Elemento => e !== null)
      : [],
  };
}

export function leggiStazione(x: unknown, def: Misure): Stazione {
  const o = (x ?? {}) as Record<string, unknown>;
  const squadre = n(o.squadre, 1, MAX_SQUADRE, 2);
  const jolly = n(o.jolly, 0, MAX_JOLLY, 0);
  // stazioni salvate prima dei tipi: "tutti insieme" diventa individuale
  const tipo: TipoLavoro = TIPI_LAVORO.some((t) => t.id === o.tipo)
    ? (o.tipo as TipoLavoro)
    : Number(o.squadre) > 1 || jolly > 0
      ? "squadre"
      : "individuale";
  return {
    ...leggiDisegno(o, def),
    titolo: s(o.titolo, 120),
    tipo,
    perGruppo: n(o.perGruppo, 2, 12, 2),
    squadre,
    jolly: tipo === "squadre" ? jolly : 0,
    composizione: leggiGruppi(o.composizione),
    jollyPersone: idPersone(o.jollyPersone, MAX_JOLLY),
  };
}

// Legge un esercizio; quelli salvati prima (un solo disegno) diventano
// un esercizio con una stazione
export function leggiEsercizio(x: unknown, def: Misure): Esercizio {
  const o = (x ?? {}) as Record<string, unknown>;
  const campo = { ...def, ...leggiMisure(o.campo, def) };
  // chi segue: prima era un nome solo
  const mister = (Array.isArray(o.mister) ? o.mister : [o.mister])
    .filter((x): x is string => typeof x === "string" && x.trim() !== "")
    .map((x) => x.trim().slice(0, 80))
    .filter((x, i, l) => l.indexOf(x) === i)
    .slice(0, 8);
  const libreria = typeof o.libreria === "string" && /^[0-9a-f-]{36}$/i.test(o.libreria) ? o.libreria : undefined;
  const stazioni =
    Array.isArray(o.stazioni) && o.stazioni.length
      ? o.stazioni.slice(0, MAX_STAZIONI).map((st) => leggiStazione(st, campo))
      : [{ ...stazioneVuota(campo), ...leggiDisegno(o, campo) }];
  return {
    mister,
    ...(uuid(o.tipologia) ? { tipologia: o.tipologia as string } : {}),
    aspetti: (Array.isArray(o.aspetti) ? o.aspetti : []).filter(uuid).slice(0, 30) as string[],
    ...(libreria ? { libreria } : {}),
    titolo: s(o.titolo, 120),
    descrizione: s(o.descrizione, 3000),
    campo,
    link: leggiLink(o.link),
    immagini: leggiImmagini(o.immagini),
    rotazione: n(o.rotazione, 1, 120, 8),
    persone: idPersone(o.persone, 60),
    gruppi: leggiGruppi(o.gruppi),
    stazioni,
  };
}

// Gli esercizi di una fase, convertendo quelle salvate col vecchio schema
export function leggiSeduta(organizzazione: unknown, esercizi: unknown, def: Misure): Esercizio[] {
  const lista = leggiEsercizi(esercizi, def);
  const o = (organizzazione ?? {}) as Record<string, unknown>;
  if (o.v === 2 || !lista.length) return lista;
  const org = leggiOrganizzazione(o);
  if (org.tipo === "stazioni" && org.ruotano && lista.length > 1) {
    // le vecchie "stazioni" erano un unico esercizio con più stazioni
    return [
      {
        ...lista[0],
        titolo: "",
        descrizione: lista
          .map((e, i) => (e.descrizione ? `Stazione ${i + 1}: ${e.descrizione}` : ""))
          .filter(Boolean)
          .join("\n"),
        link: lista.flatMap((e) => e.link ?? []).slice(0, MAX_LINK),
        immagini: lista.flatMap((e) => e.immagini ?? []).slice(0, MAX_IMMAGINI),
        rotazione: org.rotazione,
        gruppi: org.gruppi,
        stazioni: lista.map((e) => ({ ...e.stazioni[0], titolo: e.titolo })),
      },
    ];
  }
  if (org.tipo === "stazioni") return lista.map((e, i) => ({ ...e, persone: org.gruppi[i]?.persone ?? [] }));
  if (org.tipo === "squadre") {
    const e = lista[0];
    return [
      {
        ...e,
        stazioni: [{ ...e.stazioni[0], tipo: "squadre", squadre: org.numero, jolly: org.jolly, composizione: org.gruppi, jollyPersone: org.jollyPersone }],
      },
    ];
  }
  return lista.slice(0, 1);
}

// Spazio occupato da un esercizio: il rettangolo che contiene le sue stazioni
export function areaEsercizio(e: Esercizio): Rettangolo | null {
  const aree = e.stazioni.map((st) => st.area).filter((a): a is Rettangolo => a !== null);
  if (!aree.length) return null;
  const x = Math.min(...aree.map((a) => a.x));
  const y = Math.min(...aree.map((a) => a.y));
  return { x, y, w: Math.max(...aree.map((a) => a.x + a.w)) - x, h: Math.max(...aree.map((a) => a.y + a.h)) - y };
}

// Ogni stazione della fase, col numero del suo esercizio e un'etichetta
// ("2" se l'esercizio ha una stazione sola, "2.1", "2.2"… altrimenti)
export function stazioniDellaFase(esercizi: Esercizio[]) {
  return esercizi.flatMap((e, i) =>
    e.stazioni.map((st, k) => ({
      ...st,
      esercizio: i,
      stazione: k,
      etichetta: e.stazioni.length > 1 ? `${i + 1}.${k + 1}` : `${i + 1}`,
    })),
  );
}

export function riassuntoStazione(st: Stazione): string {
  if (st.tipo === "individuale") return "Lavoro individuale";
  if (st.tipo === "gruppi") return st.perGruppo === 2 ? "A coppie" : st.perGruppo === 3 ? "A terzetti" : `A gruppi da ${st.perGruppo}`;
  return `${st.squadre === 1 ? "Una squadra" : `${st.squadre} squadre`}${st.jolly ? ` + ${st.jolly} jolly` : ""}`;
}

// "Rossi M., Bianchi L."
export function testoMister(e: { mister: string[] }): string {
  return e.mister.join(", ");
}

export function riassuntoEsercizio(e: Esercizio): string {
  if (e.stazioni.length === 1) return riassuntoStazione(e.stazioni[0]);
  return `${e.stazioni.length} stazioni · cambio ogni ${e.rotazione}'`;
}

export function riassuntoFase(esercizi: Esercizio[]): string {
  if (!esercizi.length) return "Da preparare";
  if (esercizi.length === 1) return riassuntoEsercizio(esercizi[0]);
  const st = esercizi.reduce((a, e) => a + e.stazioni.length, 0);
  return `${esercizi.length} esercizi in contemporanea${st > esercizi.length ? ` · ${st} stazioni` : ""}`;
}

function leggiGruppi(v: unknown): Gruppo[] {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 12).map((g, i) => {
    const o = (g ?? {}) as Record<string, unknown>;
    return {
      nome: s(o.nome, 40) || `Gruppo ${i + 1}`,
      persone: Array.isArray(o.persone) ? o.persone.filter((p): p is string => typeof p === "string").slice(0, 40) : [],
    };
  });
}

function leggiOrganizzazione(v: unknown): OrganizzazioneVecchia {
  const o = (v ?? {}) as Record<string, unknown>;
  if (o.tipo === "stazioni")
    return { tipo: "stazioni", rotazione: n(o.rotazione, 1, 120, 8), ruotano: o.ruotano !== false, gruppi: leggiGruppi(o.gruppi) };
  if (o.tipo === "squadre")
    return {
      tipo: "squadre",
      numero: n(o.numero, 2, 6, 2),
      jolly: n(o.jolly, 0, 6, 0),
      gruppi: leggiGruppi(o.gruppi),
      jollyPersone: Array.isArray(o.jollyPersone) ? o.jollyPersone.filter((p): p is string => typeof p === "string").slice(0, 6) : [],
    };
  return { tipo: "insieme" };
}


// "18:10" dall'ora di inizio più i minuti
export function orarioDopo(ora: string | null, minuti: number): string | null {
  if (!ora) return null;
  const [h, m] = ora.split(":").map(Number);
  const t = h * 60 + m + minuti;
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export function minutiTra(ora: string | null, fine: string | null): number | null {
  if (!ora || !fine) return null;
  const a = ora.split(":").map(Number);
  const b = fine.split(":").map(Number);
  return b[0] * 60 + b[1] - (a[0] * 60 + a[1]);
}

