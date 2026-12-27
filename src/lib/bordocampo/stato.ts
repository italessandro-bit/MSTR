// Ricostruisce lo stato della partita a partire dagli eventi registrati.
// Funzione pura: stessi eventi e stesso istante danno sempre lo stesso risultato.

export type TipoEvento =
  | "formazione"
  | "inizio_tempo"
  | "fine_tempo"
  | "gol"
  | "gol_subito"
  | "cartellino_giallo"
  | "cartellino_rosso"
  | "sostituzione"
  | "scambio"
  | "infortunio"
  | "nota"
  | "fine_partita";

export type Evento = {
  id: string;
  tipo: TipoEvento;
  tempo: number;
  minuto: number | null;
  istante: string; // ISO
  persona_id: string | null;
  persona2_id: string | null;
  dettagli: Record<string, unknown>;
  annullato: boolean;
};

export type PostoInCampo = { sigla: string; x: number; y: number; persona_id: string | null };

export type Fase = "preparazione" | "in_corso" | "intervallo" | "conclusa";

export type StatoPartita = {
  fase: Fase;
  modulo: string | null;
  posti: PostoInCampo[];
  tempoCorrente: number; // tempo in corso, o l'ultimo giocato
  tempiGiocati: number;
  inizioTempoMs: number | null;
  secondiTempo: number; // secondi trascorsi nel tempo in corso
  noi: number;
  loro: number;
  sostituzioni: number;
  usciti: Set<string>; // sostituiti (non possono rientrare se i rientri non sono ammessi)
  espulsi: Set<string>;
  ammoniti: Map<string, number>;
  secondiGiocati: Map<string, number>;
  validi: Evento[]; // eventi non annullati, in ordine
};

const ms = (iso: string) => new Date(iso).getTime();

export function ordinaEventi(eventi: Evento[]): Evento[] {
  return [...eventi].sort((a, b) => ms(a.istante) - ms(b.istante));
}

export function calcolaStato(eventi: Evento[], adessoMs: number): StatoPartita {
  const validi = ordinaEventi(eventi.filter((e) => !e.annullato));
  const s: StatoPartita = {
    fase: "preparazione",
    modulo: null,
    posti: [],
    tempoCorrente: 0,
    tempiGiocati: 0,
    inizioTempoMs: null,
    secondiTempo: 0,
    noi: 0,
    loro: 0,
    sostituzioni: 0,
    usciti: new Set(),
    espulsi: new Set(),
    ammoniti: new Map(),
    secondiGiocati: new Map(),
    validi,
  };
  const entrataMs = new Map<string, number>(); // in campo dal momento indicato, a tempo in corso
  const inCorso = () => s.fase === "in_corso";

  const entra = (id: string | null, t: number) => {
    if (id && inCorso()) entrataMs.set(id, t);
  };
  const esce = (id: string | null, t: number) => {
    if (!id) return;
    const da = entrataMs.get(id);
    if (da !== undefined) {
      s.secondiGiocati.set(id, (s.secondiGiocati.get(id) ?? 0) + Math.max(0, (t - da) / 1000));
      entrataMs.delete(id);
    }
  };
  const togliDalCampo = (id: string | null, t: number) => {
    if (!id) return;
    esce(id, t);
    s.posti = s.posti.map((p) => (p.persona_id === id ? { ...p, persona_id: null } : p));
  };

  for (const e of validi) {
    const t = ms(e.istante);
    switch (e.tipo) {
      case "formazione": {
        const posti = (e.dettagli.posti as PostoInCampo[] | undefined) ?? [];
        s.posti = posti.map((p) => ({ ...p }));
        s.modulo = (e.dettagli.modulo as string | undefined) ?? null;
        break;
      }
      case "inizio_tempo":
        s.fase = "in_corso";
        s.tempoCorrente = e.tempo;
        s.inizioTempoMs = t;
        for (const p of s.posti) entra(p.persona_id, t);
        break;
      case "fine_tempo":
        for (const p of s.posti) esce(p.persona_id, t);
        s.fase = "intervallo";
        s.tempiGiocati = Math.max(s.tempiGiocati, e.tempo);
        s.inizioTempoMs = null;
        break;
      case "fine_partita":
        for (const p of s.posti) esce(p.persona_id, t);
        s.fase = "conclusa";
        s.tempiGiocati = Math.max(s.tempiGiocati, e.tempo);
        s.inizioTempoMs = null;
        break;
      case "gol":
        s.noi += 1;
        break;
      case "gol_subito":
        s.loro += 1;
        break;
      case "cartellino_giallo":
        if (e.persona_id) {
          const n = (s.ammoniti.get(e.persona_id) ?? 0) + 1;
          s.ammoniti.set(e.persona_id, n);
          if (n >= 2) {
            s.espulsi.add(e.persona_id);
            togliDalCampo(e.persona_id, t);
          }
        }
        break;
      case "cartellino_rosso":
        if (e.persona_id) {
          s.espulsi.add(e.persona_id);
          togliDalCampo(e.persona_id, t);
        }
        break;
      case "sostituzione": {
        const fuori = e.persona_id;
        const dentro = e.persona2_id;
        if (!fuori || !dentro) break;
        esce(fuori, t);
        s.posti = s.posti.map((p) => (p.persona_id === fuori ? { ...p, persona_id: dentro } : p));
        entra(dentro, t);
        s.usciti.add(fuori);
        s.usciti.delete(dentro);
        s.sostituzioni += 1;
        break;
      }
      case "scambio": {
        const a = e.persona_id;
        const b = e.persona2_id;
        if (!a || !b) break;
        s.posti = s.posti.map((p) =>
          p.persona_id === a ? { ...p, persona_id: b } : p.persona_id === b ? { ...p, persona_id: a } : p,
        );
        break;
      }
      default:
        break; // infortunio, nota: nessun effetto sullo stato
    }
  }

  if (inCorso() && s.inizioTempoMs !== null) {
    s.secondiTempo = Math.max(0, (adessoMs - s.inizioTempoMs) / 1000);
    for (const [id, da] of entrataMs) {
      s.secondiGiocati.set(id, (s.secondiGiocati.get(id) ?? 0) + Math.max(0, (adessoMs - da) / 1000));
    }
  }
  return s;
}

// Minuto da registrare per un evento che avviene adesso (1' nel primo minuto).
export function minutoCorrente(s: StatoPartita): number {
  return Math.floor(s.secondiTempo / 60) + 1;
}

export function inCampo(s: StatoPartita): string[] {
  return s.posti.map((p) => p.persona_id).filter((id): id is string => Boolean(id));
}

// Chi può entrare: convocati non in campo, non espulsi, e se i rientri non sono
// ammessi, non già sostituiti.
export function disponibiliPerEntrare(s: StatoPartita, convocati: string[], rientri: boolean): string[] {
  const campo = new Set(inCampo(s));
  return convocati.filter((id) => !campo.has(id) && !s.espulsi.has(id) && (rientri || !s.usciti.has(id)));
}

export function formattaCronometro(secondi: number): string {
  const tot = Math.floor(secondi);
  const m = Math.floor(tot / 60);
  const sec = tot % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
