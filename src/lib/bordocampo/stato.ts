// Ricostruisce lo stato della partita a partire dagli eventi registrati.
// Funzione pura: stessi eventi e stesso istante danno sempre lo stesso risultato.

export type TipoEvento =
  | "formazione"
  | "formazione_avversario"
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
  | "fine_partita"
  | "rigore_sbagliato"
  | "rigore_parato";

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
// Posto dell'avversario: numero di maglia al posto della persona
export type PostoAvversario = { sigla: string; x: number; y: number; numero: number | null; entrato?: boolean };
// Giocatore della distinta avversaria (letta dalla foto o scritta a mano)
export type VoceDistinta = { numero: number; cognome: string; titolare: boolean };

// Chi riceve un cartellino: un nostro giocatore o dello staff (persona_id),
// oppure dell'avversario: un giocatore (numero) o un membro dello staff (ruolo)
export const chiaveAvversario = (d: Record<string, unknown>) =>
  typeof d.numero === "number" ? `n:${d.numero}` : typeof d.staff === "string" ? `s:${d.staff}` : null;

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
  espulsi: Map<string, "doppio_giallo" | "diretto">; // restano in campo, sbiaditi
  ammoniti: Map<string, number>;
  entrati: Set<string>; // entrati dalla panchina
  gol: Map<string, number>;
  assist: Map<string, number>;
  autogol: Map<string, number>;
  rigoriSbagliati: Map<string, number>;
  rigoriParati: Map<string, number>; // dal nostro portiere
  avversario: {
    modulo: string | null;
    posti: PostoAvversario[];
    ammoniti: Map<string, number>; // chiave "n:7" (giocatore) o "s:Allenatore" (staff)
    espulsi: Map<string, "doppio_giallo" | "diretto">;
    gol: Map<number, number>; // per numero
    rigoriSbagliati: Map<number, number>;
    sostituzioni: number;
    distinta: VoceDistinta[];
  };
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
    espulsi: new Map(),
    ammoniti: new Map(),
    entrati: new Set(),
    gol: new Map(),
    assist: new Map(),
    autogol: new Map(),
    rigoriSbagliati: new Map(),
    rigoriParati: new Map(),
    avversario: { modulo: null, posti: [], ammoniti: new Map(), espulsi: new Map(), gol: new Map(), rigoriSbagliati: new Map(), sostituzioni: 0, distinta: [] },
    secondiGiocati: new Map(),
    validi,
  };
  const entrataMs = new Map<string, number>(); // in campo dal momento indicato, a tempo in corso
  const inCorso = () => s.fase === "in_corso";

  const entra = (id: string | null, t: number) => {
    if (id && inCorso() && !s.espulsi.has(id)) entrataMs.set(id, t);
  };
  const piu = <K,>(m: Map<K, number>, k: K) => m.set(k, (m.get(k) ?? 0) + 1);
  const esce = (id: string | null, t: number) => {
    if (!id) return;
    const da = entrataMs.get(id);
    if (da !== undefined) {
      s.secondiGiocati.set(id, (s.secondiGiocati.get(id) ?? 0) + Math.max(0, (t - da) / 1000));
      entrataMs.delete(id);
    }
  };
  // l'espulso smette di giocare ma resta disegnato nel suo posto
  const espelli = (id: string, t: number, come: "doppio_giallo" | "diretto") => {
    esce(id, t);
    if (!s.espulsi.has(id)) s.espulsi.set(id, come);
  };

  for (const e of validi) {
    const t = ms(e.istante);
    switch (e.tipo) {
      case "formazione_avversario": {
        const posti = (e.dettagli.posti as PostoAvversario[] | undefined) ?? [];
        s.avversario.posti = posti.map((p) => ({ ...p }));
        s.avversario.modulo = (e.dettagli.modulo as string | undefined) ?? null;
        if (Array.isArray(e.dettagli.distinta)) s.avversario.distinta = e.dettagli.distinta as VoceDistinta[];
        break;
      }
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
        if (e.persona_id) piu(s.gol, e.persona_id);
        if (e.persona2_id) piu(s.assist, e.persona2_id);
        break;
      case "gol_subito":
        s.loro += 1;
        if (e.persona_id && e.dettagli.autogol) piu(s.autogol, e.persona_id);
        if (typeof e.dettagli.numero === "number") piu(s.avversario.gol, e.dettagli.numero);
        break;
      // rigore non segnato: nostro (persona_id) o dell'avversario (dettagli.numero)
      case "rigore_sbagliato":
        if (e.persona_id) piu(s.rigoriSbagliati, e.persona_id);
        else if (typeof e.dettagli.numero === "number") piu(s.avversario.rigoriSbagliati, e.dettagli.numero);
        break;
      // rigore avversario parato dal nostro portiere (persona_id)
      case "rigore_parato":
        if (e.persona_id) piu(s.rigoriParati, e.persona_id);
        if (typeof e.dettagli.numero === "number") piu(s.avversario.rigoriSbagliati, e.dettagli.numero);
        break;
      case "cartellino_giallo": {
        const k = e.persona_id ?? (e.dettagli.avversario ? chiaveAvversario(e.dettagli) : null);
        if (!k) break;
        const m = e.persona_id ? s.ammoniti : s.avversario.ammoniti;
        const n = (m.get(k) ?? 0) + 1;
        m.set(k, n);
        if (n >= 2) {
          if (e.persona_id) espelli(e.persona_id, t, "doppio_giallo");
          else if (!s.avversario.espulsi.has(k)) s.avversario.espulsi.set(k, "doppio_giallo");
        }
        break;
      }
      case "cartellino_rosso": {
        if (e.persona_id) espelli(e.persona_id, t, "diretto");
        else {
          const k = e.dettagli.avversario ? chiaveAvversario(e.dettagli) : null;
          if (k && !s.avversario.espulsi.has(k)) s.avversario.espulsi.set(k, "diretto");
        }
        break;
      }
      case "sostituzione": {
        if (e.dettagli.avversario) {
          const fuori = Number(e.dettagli.esce);
          const dentro = Number(e.dettagli.entra);
          s.avversario.posti = s.avversario.posti.map((p) => (p.numero === fuori ? { ...p, numero: dentro, entrato: true } : p));
          s.avversario.sostituzioni += 1;
          break;
        }
        const fuori = e.persona_id;
        const dentro = e.persona2_id;
        if (!fuori || !dentro) break;
        esce(fuori, t);
        s.posti = s.posti.map((p) => (p.persona_id === fuori ? { ...p, persona_id: dentro } : p));
        entra(dentro, t);
        s.usciti.add(fuori);
        s.usciti.delete(dentro);
        s.entrati.add(dentro);
        s.entrati.delete(fuori);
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

// Chi sta giocando (gli espulsi restano disegnati ma non giocano)
export function inCampo(s: StatoPartita): string[] {
  return s.posti.map((p) => p.persona_id).filter((id): id is string => Boolean(id) && !s.espulsi.has(id!));
}
// Numeri degli avversari che stanno giocando
export function avversariInCampo(s: StatoPartita): number[] {
  return s.avversario.posti
    .map((p) => p.numero)
    .filter((n): n is number => n !== null && !s.avversario.espulsi.has(`n:${n}`));
}

// Chi può entrare: convocati non in campo, non espulsi, e se i rientri non sono
// ammessi, non già sostituiti.
export function disponibiliPerEntrare(s: StatoPartita, convocati: string[], rientri: boolean): string[] {
  const campo = new Set(s.posti.map((p) => p.persona_id).filter(Boolean));
  return convocati.filter((id) => !campo.has(id) && !s.espulsi.has(id) && (rientri || !s.usciti.has(id)));
}

export function formattaCronometro(secondi: number): string {
  const tot = Math.floor(secondi);
  const m = Math.floor(tot / 60);
  const sec = tot % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
