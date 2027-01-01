// Classificazione del modo di giocare (avversario e nostre tattiche).
// Fasi della fase di possesso, come nei modelli FIFA/UEFA e nelle tesi di
// match analysis: costruzione (primo terzo), sviluppo (terzo centrale),
// conclusione (ultimo terzo). Per ogni fase: modo, zona, velocità, giocate.

export type Voce = { id: string; testo: string };

export type Fase = {
  id: "costruzione" | "sviluppo" | "conclusione";
  titolo: string;
  spiegazione: string;
  modi: Voce[]; // scelta principale (una)
  giocate: Voce[]; // caratteristiche (più di una)
};

export const ZONE: Voce[] = [
  { id: "sinistra", testo: "Fascia sinistra" },
  { id: "centro", testo: "Centro" },
  { id: "destra", testo: "Fascia destra" },
];

export const VELOCITA: Voce[] = [
  { id: "lenta", testo: "Lenta, paziente" },
  { id: "media", testo: "Media" },
  { id: "veloce", testo: "Veloce, verticale" },
];

export const FASI: Fase[] = [
  {
    id: "costruzione",
    titolo: "Costruzione",
    spiegazione: "Come esce dalla propria metà campo: rimesse del portiere e primi passaggi.",
    modi: [
      { id: "dal_basso", testo: "Dal basso, palla a terra" },
      { id: "mista", testo: "Mista: dal basso, lancia se pressata" },
      { id: "difensore_lancio", testo: "Passa al difensore, che lancia" },
      { id: "rinvio_portiere", testo: "Rinvio lungo del portiere" },
      { id: "lancio_seconda_palla", testo: "Lancio sulla punta e seconda palla" },
    ],
    giocate: [
      { id: "portiere_coinvolto", testo: "Portiere coinvolto nel giro palla" },
      { id: "centrali_larghi", testo: "Centrali larghi, portiere in mezzo" },
      { id: "mediano_abbassato", testo: "Mediano che si abbassa tra i centrali" },
      { id: "terzini_alti", testo: "Terzini alti e larghi" },
      { id: "terzino_basso", testo: "Un terzino resta basso (difesa a 3)" },
      { id: "vertice_basso", testo: "Vertice basso a ricevere" },
      { id: "cerca_punta", testo: "Cerca la punta spalle alla porta" },
      { id: "cerca_esterno", testo: "Cerca l'esterno alto sulla linea" },
      { id: "regge_pressione", testo: "Regge il pressing" },
      { id: "soffre_pressione", testo: "Sotto pressione sbaglia" },
    ],
  },
  {
    id: "sviluppo",
    titolo: "Sviluppo",
    spiegazione: "Come porta la palla nella metà campo avversaria.",
    modi: [
      { id: "possesso", testo: "Possesso e giro palla" },
      { id: "fasce", testo: "Sulle fasce" },
      { id: "centrale", testo: "Per vie centrali" },
      { id: "diretto", testo: "Diretto, palla lunga avanti" },
      { id: "ripartenza", testo: "Attende e riparte in contropiede" },
    ],
    giocate: [
      { id: "sovrapposizioni", testo: "Sovrapposizioni dei terzini" },
      { id: "combinazioni", testo: "Uno-due e combinazioni strette" },
      { id: "cambi_gioco", testo: "Cambi di gioco" },
      { id: "tra_le_linee", testo: "Palla tra le linee al trequartista" },
      { id: "profondita", testo: "Palla in profondità alle spalle della difesa" },
      { id: "sponda_punta", testo: "Sponda della punta e inserimenti" },
      { id: "dribbling", testo: "Dribbling e conduzione individuale" },
      { id: "seconde_palle", testo: "Attacca le seconde palle" },
      { id: "giocatore_chiave", testo: "Passa quasi sempre da un giocatore chiave" },
    ],
  },
  {
    id: "conclusione",
    titolo: "Conclusione",
    spiegazione: "Come crea l'occasione e arriva al tiro nell'ultimo terzo.",
    modi: [
      { id: "cross_fondo", testo: "Cross dal fondo" },
      { id: "cross_trequarti", testo: "Cross dalla trequarti" },
      { id: "filtrante", testo: "Palla filtrante in profondità" },
      { id: "combinazioni_area", testo: "Combinazioni al limite e in area" },
      { id: "tiro_fuori", testo: "Tiro da fuori" },
      { id: "individuale", testo: "Giocata individuale (uno contro uno)" },
    ],
    giocate: [
      { id: "punta_testa", testo: "Punta forte di testa" },
      { id: "primo_palo", testo: "Attacca il primo palo" },
      { id: "secondo_palo", testo: "Attacca il secondo palo" },
      { id: "palla_arretrata", testo: "Palla arretrata dal fondo" },
      { id: "inserimenti", testo: "Inserimenti dei centrocampisti" },
      { id: "tiratori", testo: "Ha tiratori dalla distanza" },
      { id: "molti_in_area", testo: "Porta molti giocatori in area" },
      { id: "palle_inattive", testo: "Pericolosa su palle inattive" },
    ],
  },
];

// Quando scatta un modulo alternativo ("SE")
export const QUANDO: Voce[] = [
  { id: "in_svantaggio", testo: "Se è in svantaggio" },
  { id: "in_vantaggio", testo: "Se è in vantaggio" },
  { id: "pareggio", testo: "Se è in parità nel finale" },
  { id: "secondo_tempo", testo: "Nel secondo tempo" },
  { id: "inferiorita", testo: "Se resta in inferiorità numerica" },
  { id: "superiorita", testo: "Se è in superiorità numerica" },
  { id: "altro", testo: "Altro (vedi nota)" },
];

export type ProfiloFase = { modo: string | null; zone: string[]; velocita: string | null; giocate: string[]; note: string };
export type Alternativa = { modulo: string; quando: string; nota: string; contromossa?: string };
export type Profilo = {
  modulo: string | null;
  alternative: Alternativa[];
  fasi: Record<Fase["id"], ProfiloFase>;
  note: string;
};

export const MAX_ALTERNATIVE = 3;

export function profiloVuoto(): Profilo {
  const fase = (): ProfiloFase => ({ modo: null, zone: [], velocita: null, giocate: [], note: "" });
  return { modulo: null, alternative: [], fasi: { costruzione: fase(), sviluppo: fase(), conclusione: fase() }, note: "" };
}

// Legge un profilo salvato (jsonb), tollerando campi mancanti
export function leggiProfilo(v: unknown): Profilo {
  const base = profiloVuoto();
  if (!v || typeof v !== "object") return base;
  const o = v as Partial<Profilo>;
  const fasi = { ...base.fasi };
  for (const f of FASI) {
    const x = (o.fasi?.[f.id] ?? {}) as Partial<ProfiloFase>;
    fasi[f.id] = {
      modo: typeof x.modo === "string" ? x.modo : null,
      zone: Array.isArray(x.zone) ? x.zone : [],
      velocita: typeof x.velocita === "string" ? x.velocita : null,
      giocate: Array.isArray(x.giocate) ? x.giocate : [],
      note: typeof x.note === "string" ? x.note : "",
    };
  }
  return {
    modulo: typeof o.modulo === "string" ? o.modulo : null,
    alternative: Array.isArray(o.alternative) ? o.alternative.filter((a) => a && typeof a.modulo === "string") : [],
    fasi,
    note: typeof o.note === "string" ? o.note : "",
  };
}

// Costruisce un profilo dai campi di un modulo (prefisso: "avv" o "noi")
export function profiloDaModulo(dati: FormData, p: string): Profilo {
  const t = (k: string) => {
    const v = dati.get(`${p}.${k}`);
    return typeof v === "string" && v.trim() ? v.trim() : null;
  };
  const tutti = (k: string) => dati.getAll(`${p}.${k}`).filter((v): v is string => typeof v === "string" && v !== "");
  const valido = (v: string | null, voci: Voce[]) => (v && voci.some((x) => x.id === v) ? v : null);
  const validi = (vv: string[], voci: Voce[]) => vv.filter((v) => voci.some((x) => x.id === v));

  const profilo = profiloVuoto();
  profilo.modulo = t("modulo");
  profilo.note = t("note") ?? "";
  for (let i = 0; i < MAX_ALTERNATIVE; i++) {
    const modulo = t(`alt${i}.modulo`);
    if (!modulo) continue;
    profilo.alternative.push({
      modulo,
      quando: valido(t(`alt${i}.quando`), QUANDO) ?? "altro",
      nota: t(`alt${i}.nota`) ?? "",
      contromossa: t(`alt${i}.contromossa`) ?? undefined,
    });
  }
  for (const f of FASI) {
    profilo.fasi[f.id] = {
      modo: valido(t(`${f.id}.modo`), f.modi),
      zone: validi(tutti(`${f.id}.zone`), ZONE),
      velocita: valido(t(`${f.id}.velocita`), VELOCITA),
      giocate: validi(tutti(`${f.id}.giocate`), f.giocate),
      note: t(`${f.id}.note`) ?? "",
    };
  }
  return profilo;
}

export function testoDi(voci: Voce[], id: string | null | undefined): string | null {
  return voci.find((v) => v.id === id)?.testo ?? null;
}

// Riassunto in una riga di una fase (per le schede compatte)
export function riassuntoFase(f: Fase, x: ProfiloFase): string {
  return [
    testoDi(f.modi, x.modo),
    x.zone.length ? x.zone.map((z) => testoDi(ZONE, z)).join(", ") : null,
    testoDi(VELOCITA, x.velocita),
  ]
    .filter(Boolean)
    .join(" · ");
}
