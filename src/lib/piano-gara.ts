import { leggiDisegni, type Disegno } from "@/lib/campo";

// Classificazione del modo di giocare (avversario e nostre tattiche).
//
// Le FASI sono fisse: sono i momenti della partita dei modelli FIFA/UEFA.
// Dentro ogni fase la società definisce le DOMANDE (dimensioni) e le
// RISPOSTE (opzioni), modificabili dall'app. Regole per le domande:
//  - una domanda descrive un solo aspetto (modo, zona, ritmo, giocata…);
//  - le risposte di una domanda a scelta singola si escludono a vicenda;
//  - lo stesso concetto non compare in due domande della stessa fase;
//  - i giudizi ("dove soffre") sono domande a sé, non risposte mescolate.

export type IdFase =
  | "costruzione"
  | "sviluppo"
  | "conclusione"
  | "difesa"
  | "transizione_difensiva"
  | "transizione_offensiva";

export const FASI: { id: IdFase; titolo: string; gruppo: "Con la palla" | "Senza palla"; spiegazione: string }[] = [
  { id: "costruzione", titolo: "Costruzione", gruppo: "Con la palla", spiegazione: "Dalla rimessa del portiere al primo passaggio oltre la prima pressione." },
  { id: "sviluppo", titolo: "Sviluppo", gruppo: "Con la palla", spiegazione: "Come porta la palla dalla propria metà campo all'ultimo terzo." },
  { id: "conclusione", titolo: "Conclusione", gruppo: "Con la palla", spiegazione: "Come crea l'occasione e arriva al tiro nell'ultimo terzo." },
  { id: "difesa", titolo: "Difesa", gruppo: "Senza palla", spiegazione: "Come difende quando l'avversario ha la palla in modo organizzato." },
  { id: "transizione_difensiva", titolo: "Quando perde palla", gruppo: "Senza palla", spiegazione: "I secondi subito dopo aver perso il pallone." },
  { id: "transizione_offensiva", titolo: "Quando recupera palla", gruppo: "Con la palla", spiegazione: "I secondi subito dopo aver recuperato il pallone." },
];
// Ordine di gioco: prima con la palla, poi senza
export const ORDINE_FASI: IdFase[] = ["costruzione", "sviluppo", "conclusione", "transizione_offensiva", "difesa", "transizione_difensiva"];

// Classificazione di partenza (la società poi la modifica).
type DimensioneBase = { nome: string; aiuto?: string; multipla?: boolean; opzioni: string[] };
export const CLASSIFICAZIONE_BASE: Record<IdFase | "condizioni", DimensioneBase[]> = {
  condizioni: [
    {
      nome: "Quando cambia modulo",
      opzioni: ["In svantaggio", "In vantaggio", "In parità nel finale", "Dopo l'intervallo", "In inferiorità numerica", "In superiorità numerica"],
    },
  ],
  costruzione: [
    { nome: "Uscita", aiuto: "Come riparte dal portiere", opzioni: ["Corta, palla a terra", "Lunga", "Corta, ma lunga se pressata"] },
    {
      nome: "Bersaglio del lancio",
      aiuto: "Se lancia, verso chi",
      opzioni: ["Punta centrale", "Esterni alti", "Centrocampisti, sulla seconda palla"],
    },
    {
      nome: "Disposizione",
      aiuto: "Chi costruisce dietro",
      opzioni: ["Portiere e due centrali", "Tre dietro: mediano tra i centrali", "Tre dietro: terzino che resta basso", "Quattro in linea"],
    },
    { nome: "Lato preferito", opzioni: ["Sinistro", "Destro", "Nessuno"] },
    { nome: "Sotto pressione", aiuto: "Cosa fa se la pressiamo alta", opzioni: ["Mantiene il possesso", "Lancia lungo", "Sbaglia e perde palla"] },
  ],
  sviluppo: [
    { nome: "Stile", opzioni: ["Manovrato, con tanti passaggi", "Diretto, verticalizza appena può"] },
    { nome: "Corridoio", aiuto: "Dove passa più spesso", opzioni: ["Fasce", "Centro", "Entrambi"] },
    { nome: "Ritmo", opzioni: ["Lento", "Medio", "Alto"] },
    {
      nome: "Giocate ricorrenti",
      multipla: true,
      opzioni: [
        "Sovrapposizioni sulle fasce",
        "Combinazioni strette",
        "Palla tra le linee",
        "Lancio alle spalle della difesa",
        "Sponda della punta",
        "Conduzione palla al piede",
        "Cambio di gioco",
      ],
    },
  ],
  conclusione: [
    {
      nome: "Rifinitura",
      aiuto: "Come arriva la palla in zona tiro",
      multipla: true,
      opzioni: [
        "Cross dal fondo",
        "Cross dalla trequarti",
        "Palla filtrante",
        "Palla arretrata dal fondo",
        "Combinazione al limite",
        "Tiro da fuori",
        "Dribbling in area",
      ],
    },
    { nome: "Giocatori in area", opzioni: ["Uno o due", "Tre", "Quattro o più"] },
    { nome: "Chi conclude", opzioni: ["La punta di riferimento", "Inserimenti dei centrocampisti", "Esterni sul secondo palo", "Diversi, nessun riferimento"] },
  ],
  difesa: [
    { nome: "Altezza del blocco", aiuto: "Dove inizia a difendere", opzioni: ["Alto", "Medio", "Basso"] },
    { nome: "Pressing", opzioni: ["Continuo", "Su segnali (retropassaggio, palla al terzino…)", "Nessuno, aspetta"] },
    { nome: "Marcatura", opzioni: ["A zona", "A uomo", "Mista"] },
    { nome: "Indirizza il gioco verso", opzioni: ["L'esterno", "Il centro", "Nessuna direzione"] },
    {
      nome: "Dove soffre",
      multipla: true,
      opzioni: [
        "Alle spalle dei terzini",
        "Tra le linee",
        "Sulle palle alte",
        "Sui cambi di gioco",
        "In velocità sui centrali",
      ],
    },
  ],
  transizione_difensiva: [
    { nome: "Reazione", opzioni: ["Riaggredisce subito", "Ripiega subito", "Fa fallo tattico"] },
    { nome: "Giocatori dietro la palla", aiuto: "Quando attacca, quanti restano a coprire", opzioni: ["Pochi (due o meno)", "Tre", "Quattro o più"] },
  ],
  transizione_offensiva: [
    { nome: "Scelta", opzioni: ["Contropiede immediato", "Mette la palla al sicuro", "Dipende da dove recupera"] },
    { nome: "Come risale", opzioni: ["Lancio sulla punta", "Conduzione palla al piede", "Passaggi corti e veloci"] },
    { nome: "Giocatori che attaccano", opzioni: ["Uno o due", "Tre", "Quattro o più"] },
  ],
};

// ---------------------------------------------------------------------
// Catalogo della società (dal database)
// ---------------------------------------------------------------------
export type Opzione = { id: string; testo: string; archiviata: boolean };
export type Dimensione = {
  id: string;
  fase: IdFase | "condizioni";
  nome: string;
  aiuto: string | null;
  multipla: boolean;
  archiviata: boolean;
  opzioni: Opzione[];
};
export type Catalogo = Dimensione[];

export const attive = <T extends { archiviata: boolean }>(v: T[]) => v.filter((x) => !x.archiviata);
export function dimensioniDi(c: Catalogo, fase: IdFase | "condizioni"): Dimensione[] {
  return attive(c.filter((d) => d.fase === fase));
}
export function testoOpzione(c: Catalogo, id: string): string | null {
  for (const d of c) for (const o of d.opzioni) if (o.id === id) return o.testo;
  return null;
}

// ---------------------------------------------------------------------
// Profilo: come gioca una squadra (avversario o nostra tattica)
// ---------------------------------------------------------------------
export type Alternativa = { modulo: string; quando: string | null; nota: string; contromossa?: string };
export type ProfiloFase = { scelte: Record<string, string[]>; note: string };
// Posizioni dei giocatori sul campo: "base" per il modulo, poi fase per fase
// (es. in costruzione il terzino sale, il mediano si abbassa)
export type Posizione = { sigla: string; x: number; y: number };
export type Posizioni = Partial<Record<"base" | IdFase, Posizione[]>>;
export type Profilo = {
  modulo: string | null;
  alternative: Alternativa[];
  fasi: Partial<Record<IdFase, ProfiloFase>>;
  posizioni: Posizioni;
  disegni: Partial<Record<IdFase, Disegno[]>>; // zone e frecce disegnate, fase per fase
  note: string;
};

export const MAX_ALTERNATIVE = 3;

export function profiloVuoto(): Profilo {
  return { modulo: null, alternative: [], fasi: {}, posizioni: {}, disegni: {}, note: "" };
}

export function faseDi(p: Profilo, f: IdFase): ProfiloFase {
  return p.fasi[f] ?? { scelte: {}, note: "" };
}

// Legge un profilo salvato (jsonb), tollerando campi mancanti o vecchi formati
export function leggiProfilo(v: unknown): Profilo {
  const base = profiloVuoto();
  if (!v || typeof v !== "object") return base;
  const o = v as Record<string, unknown>;
  const fasi: Profilo["fasi"] = {};
  const lette = (o.fasi ?? {}) as Record<string, Record<string, unknown>>;
  for (const f of FASI) {
    const x = lette[f.id];
    if (!x || typeof x !== "object" || typeof x.scelte !== "object" || !x.scelte) continue;
    const scelte: Record<string, string[]> = {};
    for (const [k, val] of Object.entries(x.scelte as Record<string, unknown>))
      if (Array.isArray(val)) scelte[k] = val.filter((s): s is string => typeof s === "string");
    fasi[f.id] = { scelte, note: typeof x.note === "string" ? x.note : "" };
  }
  const alternative = Array.isArray(o.alternative)
    ? (o.alternative as Record<string, unknown>[])
        .filter((a) => a && typeof a.modulo === "string")
        .map((a) => ({
          modulo: a.modulo as string,
          quando: typeof a.quando === "string" && /^[0-9a-f-]{36}$/.test(a.quando) ? a.quando : null,
          nota: typeof a.nota === "string" ? a.nota : "",
          contromossa: typeof a.contromossa === "string" ? a.contromossa : undefined,
        }))
    : [];
  return {
    modulo: typeof o.modulo === "string" ? o.modulo : null,
    alternative,
    fasi,
    posizioni: leggiPosizioni(o.posizioni),
    disegni: leggiTuttiDisegni(o.disegni),
    note: typeof o.note === "string" ? o.note : "",
  };
}

function leggiTuttiDisegni(v: unknown): Partial<Record<IdFase, Disegno[]>> {
  const out: Partial<Record<IdFase, Disegno[]>> = {};
  if (!v || typeof v !== "object") return out;
  for (const f of FASI) {
    const l = leggiDisegni((v as Record<string, unknown>)[f.id]);
    if (l.length) out[f.id] = l;
  }
  return out;
}

function leggiPosizioni(v: unknown): Posizioni {
  const out: Posizioni = {};
  if (!v || typeof v !== "object") return out;
  for (const chiave of ["base", ...FASI.map((f) => f.id)] as const) {
    const l = (v as Record<string, unknown>)[chiave];
    if (!Array.isArray(l)) continue;
    const posti = l
      .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object")
      .map((x) => ({
        sigla: typeof x.sigla === "string" ? x.sigla.slice(0, 4) : "",
        x: Math.min(100, Math.max(0, Math.round(Number(x.x) * 10) / 10)),
        y: Math.min(100, Math.max(0, Math.round(Number(x.y) * 10) / 10)),
      }))
      .filter((x) => Number.isFinite(x.x) && Number.isFinite(x.y))
      .slice(0, 11);
    if (posti.length) out[chiave] = posti;
  }
  return out;
}

export function profiloVuotoDavvero(p: Profilo): boolean {
  return (
    !p.modulo &&
    p.alternative.length === 0 &&
    !p.note &&
    Object.keys(p.posizioni).length === 0 &&
    Object.keys(p.disegni).length === 0 &&
    Object.values(p.fasi).every((f) => !f || (!f.note && Object.values(f.scelte).every((s) => s.length === 0)))
  );
}

// Legge il profilo inviato dalla lavagna (campo "<prefisso>.json") e tiene
// solo ciò che esiste nel catalogo della società
export function profiloDaModulo(dati: FormData, p: string, catalogo: Catalogo): Profilo {
  let grezzo: unknown = null;
  try {
    grezzo = JSON.parse(String(dati.get(`${p}.json`) ?? "null"));
  } catch {
    grezzo = null;
  }
  const letto = leggiProfilo(grezzo);
  const condizioni = new Set(catalogo.filter((d) => d.fase === "condizioni").flatMap((d) => d.opzioni.map((o) => o.id)));
  const profilo: Profilo = {
    ...letto,
    modulo: letto.modulo?.slice(0, 20) ?? null,
    note: letto.note.slice(0, 4000),
    alternative: letto.alternative.slice(0, MAX_ALTERNATIVE).map((a) => ({
      modulo: a.modulo.slice(0, 20),
      quando: a.quando && condizioni.has(a.quando) ? a.quando : null,
      nota: a.nota.slice(0, 500),
      contromossa: a.contromossa?.slice(0, 500) || undefined,
    })),
    fasi: {},
  };
  for (const f of FASI) {
    const x = faseDi(letto, f.id);
    const scelte: Record<string, string[]> = {};
    for (const d of catalogo.filter((y) => y.fase === f.id)) {
      const valide = new Set(d.opzioni.map((o) => o.id));
      const date = [...new Set((x.scelte[d.id] ?? []).filter((v) => valide.has(v)))];
      if (date.length) scelte[d.id] = d.multipla ? date : date.slice(0, 1);
    }
    const note = x.note.slice(0, 2000);
    if (Object.keys(scelte).length || note) profilo.fasi[f.id] = { scelte, note };
  }
  return profilo;
}

// Riassunto di una fase: "Domanda: risposta, risposta" per le domande compilate
export function riassuntoFase(c: Catalogo, p: Profilo, f: IdFase): { nome: string; testo: string }[] {
  const x = faseDi(p, f);
  return c
    .filter((d) => d.fase === f)
    .map((d) => ({
      nome: d.nome,
      testo: (x.scelte[d.id] ?? []).map((id) => testoOpzione(c, id)).filter(Boolean).join(", "),
    }))
    .filter((r) => r.testo);
}
