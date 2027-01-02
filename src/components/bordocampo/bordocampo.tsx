"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  HeartPulse,
  ListOrdered,
  NotebookPen,
  Timer,
  Undo2,
  UserRound,
  Users,
  Whistle,
  Shirt,
  Camera,
  LayoutGrid,
} from "lucide-react";
import { CampoPartita, type Pedina } from "./campo";
import { DistintaAvversaria } from "./distinta-avversaria";
import { BottoneGrande, Foglio } from "./foglio";
import { IconaAutogol, IconaCambio, IconaCartellino, IconaFreccia, IconaMaglia, IconaPallone, IconaRigoreParato, IconaRigoreSbagliato, IconaScarpino } from "./icone";
import { useEventi } from "./usa-eventi";
import { GRIGLIA_LIBERA, moduliPer, nomeModuloLibero, ricollocaGiocatori, type Posto } from "@/lib/bordocampo/moduli";
import {
  avversariInCampo,
  calcolaStato,
  disponibiliPerEntrare,
  formattaCronometro,
  inCampo,
  minutoCorrente,
  type Evento,
  type PostoAvversario,
  type VoceDistinta,
  type PostoInCampo,
  type TipoEvento,
} from "@/lib/bordocampo/stato";
import {
  COLORI_MAGLIA,
  DETTAGLI_GOL,
  DETTAGLI_INFORTUNIO,
  MOTIVI_CAMBIO,
  ESITI_RIGORE,
  MOTIVI_GIALLO,
  MOTIVI_ROSSO,
  MOTIVI_STAFF,
  RUOLI_STAFF_AVVERSARIO,
  testoSu,
  type Gruppo,
} from "@/lib/bordocampo/dettagli";
import type { Misure } from "@/lib/seduta";
import { clientBrowser } from "@/lib/supabase/browser";

export type Convocato = {
  id: string;
  nome: string;
  cognome: string;
  numero: number | null;
  ruolo: string | null;
  posizioni: string[];
};
export type MembroStaff = { id: string; nome: string; cognome: string; ruolo: string | null };

type Partita = {
  avversario: string;
  in_casa: boolean;
  giocatori_per_parte: number;
  numero_tempi: number;
  durata_tempo_min: number;
  rientri_ammessi: boolean;
  max_sostituzioni: number | null;
};


type Pannello =
  | { tipo: "giocatore"; persona: string }
  | { tipo: "avversario"; numero: number }
  | { tipo: "staff"; persona: string }
  | { tipo: "staff_avversario" }
  | { tipo: "gol_nostro" }
  | { tipo: "assist"; evento: string; marcatore: string }
  | { tipo: "gol_subito" }
  | { tipo: "autogol_nostro" }
  | { tipo: "dettagli"; evento: string; titolo: string; gruppi: Gruppo[]; poi?: Pannello }
  | { tipo: "motivo"; evento: string; titolo: string; voci: string[]; annulla: string }
  | { tipo: "cambio"; esce: string; motivo?: string }
  | { tipo: "entra"; entra: string }
  | { tipo: "cambio_avversario"; esce: number }
  | { tipo: "numero_avversario"; indice: number }
  | { tipo: "modulo_avversario" }
  | { tipo: "maglie" }
  | { tipo: "scambio"; persona: string }
  | { tipo: "nota"; persona: string | null; dettagli?: Record<string, unknown>; titolo?: string }
  | { tipo: "cronaca" }
  | { tipo: "minuti" }
  | { tipo: "numeri" }
  | { tipo: "distinta" }
  | { tipo: "cambio_modulo" }
  | { tipo: "esito_rigore"; persona?: string; numero?: number }
  | { tipo: "rigore_parato"; portiere: string }
  | { tipo: "minuto"; evento: string }
  | { tipo: "numero_nostro"; persona: string; poi?: Pannello }
  | null;

// Cosa si vede sul campo
type VistaSquadre = "noi" | "entrambe" | "loro";

// Posizioni dell'avversario con un modulo; i numeri di maglia si inseriscono
// quando si vuole (di solito nei primi minuti)
function postiAvversario(massimo: number, modulo?: string, numeri: (number | null)[] = []): { modulo: string; posti: PostoAvversario[] } {
  const moduli = moduliPer(massimo);
  const m = moduli.find((x) => x.nome === modulo) ?? moduli[0];
  return {
    modulo: m.nome,
    posti: m.posti.map((p, i) => ({ sigla: p.sigla, x: p.x, y: p.y, numero: numeri[i] ?? null })),
  };
}

export function Bordocampo({
  attivitaId,
  societaId,
  moduloPianoGara = null,
  societa,
  contesto,
  squadraId,
  preferiti,
  partita,
  convocati: convocatiIniziali,
  staff,
  misure,
  maglieIniziali,
  eventiIniziali,
  puoModificare,
}: {
  attivitaId: string;
  societaId: string;
  moduloPianoGara?: string | null;
  societa: string;
  contesto: string; // categoria e tipo di partita, es. "Allievi · Campionato"
  squadraId: string;
  preferiti: Preferito[];
  partita: Partita;
  convocati: Convocato[];
  staff: MembroStaff[];
  misure: Misure;
  maglieIniziali: { noi: string; loro: string };
  eventiIniziali: Evento[];
  puoModificare: boolean;
}) {
  const { eventi, registra, modifica, inAttesa, errore } = useEventi(attivitaId, societaId, eventiIniziali);
  const [adesso, setAdesso] = useState(() => Date.now());
  const [pannello, setPannello] = useState<Pannello>(null);
  const [maglie, setMaglie] = useState(maglieIniziali);
  const [vista, setVista] = useState<VistaSquadre>("entrambe");
  // numeri di maglia scritti qui (si salvano nella convocazione della partita)
  const [numeri, setNumeri] = useState<Map<string, number | null>>(new Map());
  const convocati = useMemo(
    () => convocatiIniziali.map((c) => (numeri.has(c.id) ? { ...c, numero: numeri.get(c.id) ?? null } : c)),
    [convocatiIniziali, numeri],
  );
  const salvaNumero = (persona: string, numero: number | null) => {
    setNumeri((m) => new Map(m).set(persona, numero));
    void clientBrowser()
      .from("partecipazione")
      .update({ numero_maglia: numero })
      .eq("attivita_id", attivitaId)
      .eq("persona_id", persona);
  };
  const stato = useMemo(() => calcolaStato(eventi, adesso), [eventi, adesso]);

  // Cronometro: aggiorna ogni secondo
  useEffect(() => {
    const t = setInterval(() => setAdesso(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Tiene lo schermo acceso durante la partita
  useEffect(() => {
    if (stato.fase !== "in_corso" && stato.fase !== "intervallo") return;
    let blocco: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock
      ?.request("screen")
      .then((b) => (blocco = b))
      .catch(() => undefined);
    return () => {
      void blocco?.release().catch(() => undefined);
    };
  }, [stato.fase]);

  const perId = useMemo(() => new Map(convocati.map((c) => [c.id, c])), [convocati]);
  const staffPerId = useMemo(() => new Map(staff.map((c) => [c.id, c])), [staff]);
  const nome = (id: string | null | undefined) => {
    const c = id ? perId.get(id) : undefined;
    if (c) return `${c.numero !== null ? `${c.numero} ` : ""}${c.cognome}`;
    const s = id ? staffPerId.get(id) : undefined;
    return s ? `${s.cognome}${s.ruolo ? ` (${s.ruolo.toLowerCase()})` : ""}` : "—";
  };

  const base = () => ({
    tempo: stato.tempoCorrente || 1,
    minuto: stato.fase === "in_corso" ? minutoCorrente(stato) : null,
    persona_id: null,
    persona2_id: null,
  });
  // Evento al minuto attuale; a partita iniziata compare la barra per spostarne il minuto
  const [ultimo, setUltimo] = useState<string | null>(null);
  const evento = (tipo: TipoEvento, campi: Partial<Evento> = {}) => {
    const e = registra({ ...base(), tipo, ...campi });
    if ((stato.fase === "in_corso" || stato.fase === "intervallo") && CON_MINUTO.has(tipo)) setUltimo(e.id);
    return e;
  };

  // --- Minuto degli eventi: si parte da quello attuale, poi si corregge ---
  const inizioTempo = (t: number) => {
    const e = stato.validi.find((x) => x.tipo === "inizio_tempo" && x.tempo === t);
    return e ? Date.parse(e.istante) : null;
  };
  const fineTempo = (t: number) => {
    const e = stato.validi.find((x) => x.tipo === "fine_tempo" && x.tempo === t);
    return e ? Date.parse(e.istante) : Date.now();
  };
  const spostaA = (e: Evento, tempo: number, ms: number) => {
    const inizio = inizioTempo(tempo);
    if (inizio === null) return;
    const t = Math.min(Math.max(ms, inizio + 1000), fineTempo(tempo) - 1000);
    const { dal_primo_minuto: _tolto, ...dettagli } = e.dettagli;
    void _tolto;
    modifica(e.id, { tempo, istante: new Date(t).toISOString(), minuto: Math.floor((t - inizio) / 60000) + 1, dettagli });
  };
  const indietro = (e: Evento, secondi: number) => spostaA(e, e.tempo, Date.parse(e.istante) - secondi * 1000);
  const alMinuto = (e: Evento, tempo: number, minuto: number) => {
    const inizio = inizioTempo(tempo);
    if (inizio !== null) spostaA(e, tempo, inizio + (minuto - 1) * 60000 + 30000);
  };
  // Cambi di modulo e formazione avversaria possono valere "dal primo minuto":
  // si mettono subito dopo la formazione iniziale (se non ci sono stati cambi)
  const puoDalPrimo = (e: Evento): boolean =>
    (e.tipo === "formazione" && Boolean(e.dettagli.cambio_modulo) && !stato.validi.some((x) => x.tipo === "sostituzione" && !x.dettagli.avversario)) ||
    (e.tipo === "formazione_avversario" && !stato.validi.some((x) => x.tipo === "sostituzione" && x.dettagli.avversario));
  const dalPrimo = (e: Evento) => {
    const iniziale = stato.validi.find((x) => x.tipo === e.tipo && x.id !== e.id && !x.dettagli.cambio_modulo);
    const inizio = inizioTempo(1);
    const ms = iniziale ? Date.parse(iniziale.istante) + 1 : inizio !== null ? inizio - 1 : Date.parse(e.istante);
    modifica(e.id, { tempo: 1, istante: new Date(ms).toISOString(), minuto: null, dettagli: { ...e.dettagli, dal_primo_minuto: true } });
  };
  const eventoUltimo = ultimo ? stato.validi.find((e) => e.id === ultimo) : undefined;
  useEffect(() => {
    if (!ultimo) return;
    const t = setTimeout(() => setUltimo(null), 25000);
    return () => clearTimeout(t);
  }, [ultimo]);

  const aggiornaStatoAttivita = (valore: "in_corso" | "conclusa" | "programmata") => {
    void clientBrowser().from("attivita").update({ stato: valore }).eq("id", attivitaId);
  };
  const salvaMaglie = (nuove: { noi: string; loro: string }) => {
    setMaglie(nuove);
    void clientBrowser().from("partita").update({ maglia_noi: nuove.noi, maglia_loro: nuove.loro }).eq("attivita_id", attivitaId);
  };

  const ospiti = !partita.in_casa;
  const nomeNoi = societa;
  const titoloPunteggio = ospiti
    ? `${partita.avversario} ${stato.loro} – ${stato.noi} ${nomeNoi}`
    : `${nomeNoi} ${stato.noi} – ${stato.loro} ${partita.avversario}`;

  // formazione dell'avversario: quella registrata o, se manca, una di partenza
  const avv = stato.avversario.posti.length
    ? { modulo: stato.avversario.modulo ?? "", posti: stato.avversario.posti }
    : postiAvversario(partita.giocatori_per_parte, moduloPianoGara ?? undefined);
  // il modulo avversario è "definito" quando è stato scritto qui o nel piano gara
  const avversarioDefinito = stato.avversario.posti.length > 0 || moduloPianoGara !== null;
  const salvaAvversario = (modulo: string, posti: PostoAvversario[], distinta?: VoceDistinta[]) =>
    evento("formazione_avversario", { dettagli: distinta ? { modulo, posti, distinta } : { modulo, posti }, ...(stato.fase === "preparazione" ? { minuto: null } : {}) });
  // cognome dell'avversario dalla distinta (se c'è)
  const cognomeAvv = (n: number | null | undefined) => (n == null ? "" : (stato.avversario.distinta.find((d) => d.numero === n)?.cognome ?? ""));

  const foglioDistinta =
    pannello?.tipo === "distinta" ? (
      <DistintaAvversaria
        avversario={partita.avversario}
        formato={partita.giocatori_per_parte}
        modulo={avv.modulo}
        posti={avv.posti}
        distinta={stato.avversario.distinta}
        misure={misure}
        colore={maglie.loro}
        onChiudi={() => setPannello(null)}
        onSalva={(modulo, posti, distinta) => {
          // chi era entrato resta segnato come entrato
          salvaAvversario(modulo, posti.map((p, i) => ({ ...p, entrato: avv.posti[i]?.entrato })), distinta);
          setPannello(null);
        }}
      />
    ) : null;

  // Numeri di maglia dei nostri: elenco e tastierino (in preparazione e in partita)
  const foglioNumeri =
    pannello?.tipo === "numeri" ? (
      <Foglio titolo="Numeri di maglia" onChiudi={() => setPannello(null)}>
        <p className="mb-2 text-xs text-slate-500">Tocca un giocatore per scrivere o cambiare il numero. Vale per questa partita.</p>
        <div className="grid grid-cols-2 gap-2">
          {[...convocati]
            .sort((a, b) => (a.numero ?? 999) - (b.numero ?? 999) || a.cognome.localeCompare(b.cognome))
            .map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setPannello({ tipo: "numero_nostro", persona: c.id, poi: { tipo: "numeri" } })}
                className="flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 bg-white px-2 text-left text-sm font-semibold"
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-400 text-sm font-black"
                  style={c.numero !== null ? { backgroundColor: maglie.noi, color: testoSu(maglie.noi) } : undefined}
                >
                  {c.numero ?? "?"}
                </span>
                <span className="truncate">{c.cognome}</span>
              </button>
            ))}
        </div>
      </Foglio>
    ) : pannello?.tipo === "numero_nostro" ? (
      <FoglioNumero
        titolo={`Numero di maglia di ${convocati.find((c) => c.id === pannello.persona)?.cognome ?? ""}`}
        avviso="Numero già usato da un compagno."
        occupati={convocati.filter((c) => c.id !== pannello.persona).map((c) => c.numero).filter((n): n is number => n !== null)}
        onChiudi={() => setPannello(pannello.poi ?? null)}
        onScegli={(n) => {
          salvaNumero(pannello.persona, n);
          setPannello(pannello.poi ?? null);
        }}
      />
    ) : null;

  if (!puoModificare) {
    return (
      <Guscio attivitaId={attivitaId} inAttesa={0} errore={null}>
        <p className="mt-6 text-center text-sm text-slate-600">Non hai i permessi per usare il Bordocampo di questa partita.</p>
      </Guscio>
    );
  }

  // -------------------------------------------------------------------
  // Preparazione: scelta del modulo e della formazione iniziale
  // -------------------------------------------------------------------
  if (stato.fase === "preparazione") {
    return (
      <Guscio attivitaId={attivitaId} inAttesa={inAttesa} errore={errore}>
        <Preparazione
          partita={partita}
          convocati={convocati}
          postiSalvati={stato.posti}
          moduloSalvato={stato.modulo}
          moduloAvversario={avv.modulo}
          onModuloAvversario={(m) => {
            const a = postiAvversario(partita.giocatori_per_parte, m, avv.posti.map((p) => p.numero));
            salvaAvversario(a.modulo, a.posti);
          }}
          onDistinta={() => setPannello({ tipo: "distinta" })}
          distintaLetta={stato.avversario.distinta.length}
          avversarioDefinito={avversarioDefinito}
          daPianoGara={!stato.avversario.posti.length && moduloPianoGara !== null}
          misure={misure}
          maglie={maglie}
          onMaglie={() => setPannello({ tipo: "maglie" })}
          onNumeri={() => setPannello({ tipo: "numeri" })}
          onNumero={(id) => setPannello({ tipo: "numero_nostro", persona: id })}
          onInizia={(modulo, posti) => {
            evento("formazione", { dettagli: { modulo, posti }, minuto: null });
            // l'avversario: se non è mai stato indicato, il modulo di partenza
            // (un istante dopo la formazione, così l'ordine è sicuro)
            if (!stato.avversario.posti.length) setTimeout(() => salvaAvversario(avv.modulo, avv.posti), 10);
            setTimeout(() => {
              registra({ tempo: 1, minuto: 0, persona_id: null, persona2_id: null, tipo: "inizio_tempo" });
              aggiornaStatoAttivita("in_corso");
            }, 25);
          }}
          titolo={titoloPunteggio}
          contesto={contesto}
          preferitiIniziali={preferiti}
          societaId={societaId}
          squadraId={squadraId}
        />
        {pannello?.tipo === "maglie" ? (
          <FoglioMaglie maglie={maglie} avversario={partita.avversario} noi={nomeNoi} onCambia={salvaMaglie} onChiudi={() => setPannello(null)} />
        ) : null}
        {foglioNumeri}
        {foglioDistinta}
      </Guscio>
    );
  }

  // -------------------------------------------------------------------
  // Partita conclusa: riepilogo
  // -------------------------------------------------------------------
  if (stato.fase === "conclusa") {
    const fine = [...stato.validi].reverse().find((e) => e.tipo === "fine_partita");
    return (
      <Guscio attivitaId={attivitaId} inAttesa={inAttesa} errore={errore}>
        <Riepilogo
          titolo={titoloPunteggio}
          contesto={contesto}
          eventi={stato.validi}
          nome={nome}
          minuti={convocati
            .map((c) => ({ id: c.id, minuti: Math.round((stato.secondiGiocati.get(c.id) ?? 0) / 60) }))
            .sort((a, b) => b.minuti - a.minuti)}
        />
        {fine ? (
          <button
            type="button"
            onClick={() => {
              if (confirm("Riaprire la partita? La fine partita verrà annullata.")) {
                modifica(fine.id, { annullato: true });
                aggiornaStatoAttivita("in_corso");
              }
            }}
            className="mt-6 w-full rounded-xl border border-slate-300 bg-white py-3 text-sm font-semibold text-slate-700"
          >
            Riapri la partita
          </button>
        ) : null}
      </Guscio>
    );
  }

  // -------------------------------------------------------------------
  // Partita in corso o intervallo
  // -------------------------------------------------------------------
  const disponibili = disponibiliPerEntrare(
    stato,
    convocati.map((c) => c.id),
    partita.rientri_ammessi,
  );
  const limiteCambi = partita.max_sostituzioni !== null && stato.sostituzioni >= partita.max_sostituzioni;
  const durata = partita.durata_tempo_min * 60;
  const recupero = stato.fase === "in_corso" && stato.secondiTempo > durata;
  const ultimoTempo = stato.tempiGiocati >= partita.numero_tempi;
  const campo = inCampo(stato);
  const numeriAvv = avversariInCampo(stato).length ? avversariInCampo(stato) : avv.posti.map((p) => p.numero).filter((n): n is number => n !== null);
  const ultimoAnnullabile = [...stato.validi]
    .reverse()
    .find((e) => (e.tipo !== "formazione" || e.dettagli.cambio_modulo) && e.tipo !== "formazione_avversario");
  const inCampoSet = new Set(stato.posti.map((p) => p.persona_id).filter(Boolean));
  const panchina = convocati.filter((c) => !inCampoSet.has(c.id));

  // Cartellino da mostrare per un nostro tesserato (giocatore o staff)
  const cartellinoDi = (id: string): "giallo" | "rosso" | "doppio" | undefined => {
    const esp = stato.espulsi.get(id);
    if (esp) return esp === "doppio_giallo" ? "doppio" : "rosso";
    return (stato.ammoniti.get(id) ?? 0) > 0 ? "giallo" : undefined;
  };
  const cartellinoAvv = (k: string): "giallo" | "rosso" | "doppio" | undefined => {
    const esp = stato.avversario.espulsi.get(k);
    if (esp) return esp === "doppio_giallo" ? "doppio" : "rosso";
    return (stato.avversario.ammoniti.get(k) ?? 0) > 0 ? "giallo" : undefined;
  };

  // --- Pedine sul campo: posizioni dei moduli; una squadra alla volta o entrambe ---
  const nostre: Pedina[] = stato.posti.map((p, i) => {
    const id = p.persona_id;
    const c = id ? perId.get(id) : undefined;
    if (!id || !c) return { chiave: `n${i}`, x: p.x, y: p.y, colore: maglie.noi, testoColore: testoSu(maglie.noi), testo: "", vuota: true };
    return {
      chiave: `n${i}`,
      squadra: "noi",
      portiere: p.sigla === "POR",
      x: p.x,
      y: p.y,
      colore: maglie.noi,
      testoColore: testoSu(maglie.noi),
      testo: c.numero !== null ? String(c.numero) : "?",
      etichetta: vista === "noi" ? c.cognome : undefined,
      sbiadita: stato.espulsi.has(id),
      segni: {
        gol: stato.gol.get(id),
        assist: stato.assist.get(id),
        autogol: stato.autogol.get(id),
        rigoriSbagliati: stato.rigoriSbagliati.get(id),
        rigoriParati: stato.rigoriParati.get(id),
        cartellino: cartellinoDi(id),
        entrato: stato.entrati.has(id),
      },
      onTocca: () => setPannello({ tipo: "giocatore", persona: id }),
    };
  });
  const loro: Pedina[] = avv.posti.map((p, i) => {
    const k = p.numero !== null ? `n:${p.numero}` : "";
    return {
      chiave: `a${i}`,
      squadra: "loro",
      portiere: p.sigla === "POR",
      x: 100 - p.x,
      y: 100 - p.y,
      colore: maglie.loro,
      testoColore: testoSu(maglie.loro),
      testo: p.numero !== null ? String(p.numero) : "",
      etichetta: vista === "loro" ? cognomeAvv(p.numero) || undefined : undefined,
      sbiadita: stato.avversario.espulsi.has(k),
      segni: {
        gol: p.numero !== null ? stato.avversario.gol.get(p.numero) : undefined,
        rigoriSbagliati: p.numero !== null ? stato.avversario.rigoriSbagliati.get(p.numero) : undefined,
        cartellino: k ? cartellinoAvv(k) : undefined,
        entrato: p.entrato,
      },
      // senza numero, il primo tocco serve a scriverlo
      onTocca: () => setPannello(p.numero !== null ? { tipo: "avversario", numero: p.numero } : { tipo: "numero_avversario", indice: i }),
    };
  });
  const senzaNumero = avv.posti.filter((p) => p.numero === null).length;
  const portiereNostro = stato.posti.find((p) => p.sigla === "POR" && p.persona_id && !stato.espulsi.has(p.persona_id))?.persona_id ?? null;

  // Dopo un evento: motivo (cartellini, cambi) o dettagli (gol, infortuni)
  const chiediMotivo = (e: Evento, titolo: string, voci: string[], annulla: string) =>
    setPannello({ tipo: "motivo", evento: e.id, titolo, voci, annulla });
  const cartellino = (tipo: "giallo" | "rosso", campi: Partial<Evento>, chi: string, motivi: string[]) => {
    const e = evento(tipo === "giallo" ? "cartellino_giallo" : "cartellino_rosso", campi);
    chiediMotivo(e, `${tipo === "giallo" ? "Giallo" : "Rosso"} a ${chi} · perché?`, motivi, tipo === "giallo" ? "Annulla ammonizione" : "Annulla espulsione");
  };
  const dettagliGol = (e: Evento, nostro: boolean) =>
    setPannello({ tipo: "dettagli", evento: e.id, titolo: nostro ? "Com'è nato il gol?" : "Gol subito · com'è nato?", gruppi: DETTAGLI_GOL });
  const cambia = (esce: string, entra: string, motivo?: string) => {
    const e = evento("sostituzione", { persona_id: esce, persona2_id: entra, dettagli: motivo ? { motivo } : {} });
    if (!motivo) chiediMotivo(e, `Esce ${nome(esce)} · perché?`, MOTIVI_CAMBIO, "Annulla cambio");
    else setPannello(null);
  };

  return (
    <Guscio attivitaId={attivitaId} inAttesa={inAttesa} errore={errore}>
      {/* Punteggio e cronometro */}
      <div className="sticky top-0 z-20 -mx-3 mb-2 bg-slate-900 px-3 pb-2 pt-1.5 text-white">
        <div className="flex items-center gap-2">
          <NomeSquadra nome={ospiti ? partita.avversario : nomeNoi} colore={ospiti ? maglie.loro : maglie.noi} />
          <p className="shrink-0 text-3xl font-black tabular-nums">
            {ospiti ? stato.loro : stato.noi}
            <span className="mx-1.5 text-slate-500">–</span>
            {ospiti ? stato.noi : stato.loro}
          </p>
          <NomeSquadra nome={ospiti ? nomeNoi : partita.avversario} colore={ospiti ? maglie.noi : maglie.loro} destra />
        </div>
        <div className="mt-1 flex items-center gap-2">
          {stato.fase === "in_corso" ? (
            <>
              <span className="text-xs font-semibold uppercase text-slate-400">{stato.tempoCorrente}° T</span>
              <span suppressHydrationWarning className={`text-2xl font-black tabular-nums ${recupero ? "text-amber-300" : ""}`}>{formattaCronometro(stato.secondiTempo)}</span>
              {recupero ? <span className="text-xs font-bold text-amber-300">+{Math.floor((stato.secondiTempo - durata) / 60) + 1}&apos;</span> : null}
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Terminare il ${stato.tempoCorrente}° tempo?`)) evento("fine_tempo");
                }}
                className="ml-auto flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-sm font-bold"
              >
                <Whistle className="h-4 w-4" /> Fine {stato.tempoCorrente}° tempo
              </button>
            </>
          ) : (
            <>
              <span className="text-sm font-bold text-amber-300">{ultimoTempo ? "Tempi finiti" : `Fine ${stato.tempiGiocati}° tempo`}</span>
              <div className="ml-auto flex gap-1.5">
                {!ultimoTempo ? (
                  <button
                    type="button"
                    onClick={() => registra({ tempo: stato.tempiGiocati + 1, minuto: 0, persona_id: null, persona2_id: null, tipo: "inizio_tempo" })}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-sm font-bold text-slate-900"
                  >
                    <Whistle className="h-4 w-4" /> Inizia {stato.tempiGiocati + 1}° tempo
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Chiudere la partita?")) {
                      registra({ tempo: stato.tempiGiocati || 1, minuto: null, persona_id: null, persona2_id: null, tipo: "fine_partita" });
                      aggiornaStatoAttivita("conclusa");
                    }
                  }}
                  className={`rounded-xl px-3 py-2 text-sm font-bold ${ultimoTempo ? "bg-emerald-500 text-slate-900" : "bg-white/10"}`}
                >
                  Fine partita
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <SceltaVista vista={vista} onVista={setVista} maglie={maglie} />
      <CampoPartita
        misure={misure}
        pedine={vista === "noi" ? nostre : vista === "loro" ? loro : [...loro, ...nostre]}
        sfalsa={vista === "entrambe"}
        className="mx-auto max-h-[calc(100svh-13rem)] w-full rounded-xl"
      />
      {nostre.some((p) => p.testo === "?") ? (
        <button type="button" onClick={() => setPannello({ tipo: "numeri" })} className="mt-1.5 block w-full text-center text-xs font-semibold text-emerald-800">
          Alcuni giocatori non hanno il numero di maglia: tocca qui per scriverlo.
        </button>
      ) : null}
      {vista !== "noi" && senzaNumero > 0 ? (
        <p className="mt-1.5 text-center text-xs text-slate-500">
          Tocca un avversario per scrivere il suo numero di maglia ({avv.posti.length - senzaNumero}/{avv.posti.length}).
        </p>
      ) : null}

      {/* Panchina */}
      <div className="mt-3">
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          Panchina · cambi {stato.sostituzioni}
          {partita.max_sostituzioni !== null ? `/${partita.max_sostituzioni}` : ""}
          {limiteCambi ? <span className="ml-1 text-amber-700">· limite raggiunto</span> : null}
        </p>
        {panchina.length === 0 ? (
          <p className="text-sm text-slate-500">Nessuno in panchina.</p>
        ) : (
          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
            {panchina.map((c) => {
              const puo = disponibili.includes(c.id) && !limiteCambi;
              const car = cartellinoDi(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => (puo ? setPannello({ tipo: "entra", entra: c.id }) : setPannello({ tipo: "nota", persona: c.id }))}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full border border-slate-300 bg-white py-1 pl-1 pr-2.5 text-sm font-semibold ${puo ? "" : "opacity-60"}`}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-400 text-xs font-black" style={{ backgroundColor: maglie.noi, color: testoSu(maglie.noi) }}>
                    {c.numero ?? "–"}
                  </span>
                  {c.cognome}
                  {stato.usciti.has(c.id) ? <IconaFreccia verso="esce" className="h-4 w-4" titolo="Uscito" /> : null}
                  <Segni
                    gol={stato.gol.get(c.id)}
                    assist={stato.assist.get(c.id)}
                    autogol={stato.autogol.get(c.id)}
                    rigoriSbagliati={stato.rigoriSbagliati.get(c.id)}
                    rigoriParati={stato.rigoriParati.get(c.id)}
                    cartellino={car}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Staff: cartellini anche a mister e dirigenti, nostri e avversari */}
      <div className="mt-2">
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Staff in panchina</p>
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
          {staff.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setPannello({ tipo: "staff", persona: s.id })}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border border-slate-300 bg-white py-1.5 pl-2 pr-3 text-sm font-semibold ${stato.espulsi.has(s.id) ? "opacity-50" : ""}`}
            >
              <UserRound className="h-4 w-4 text-slate-500" />
              {s.cognome}
              {s.ruolo ? <span className="text-xs font-normal text-slate-500">{s.ruolo}</span> : null}
              <Segni cartellino={cartellinoDi(s.id)} />
            </button>
          ))}
          {[...new Set([...stato.avversario.ammoniti.keys(), ...stato.avversario.espulsi.keys()])]
            .filter((k) => k.startsWith("s:"))
            .map((k) => (
              <span key={k} className="flex shrink-0 items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 py-1.5 pl-2 pr-3 text-sm font-semibold">
                <IconaMaglia colore={maglie.loro} className="h-4 w-4" />
                {k.slice(2)} avv.
                <Segni cartellino={cartellinoAvv(k)} />
              </span>
            ))}
          <button
            type="button"
            onClick={() => setPannello({ tipo: "staff_avversario" })}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-dashed border-slate-400 bg-white py-1.5 pl-2 pr-3 text-sm font-semibold text-slate-700"
          >
            <IconaMaglia colore={maglie.loro} className="h-4 w-4" />
            Staff avversario
          </button>
        </div>
      </div>

      {/* Azioni principali */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <BottoneIcona tono="verde" icona={<IconaPallone className="h-6 w-6" />} onClick={() => setPannello({ tipo: "gol_nostro" })}>
          Gol nostro
        </BottoneIcona>
        <BottoneIcona tono="rosso" icona={<IconaPallone className="h-6 w-6" />} onClick={() => setPannello({ tipo: "gol_subito" })}>
          Gol subito
        </BottoneIcona>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Tasto icona={<ListOrdered className="h-5 w-5" />} onClick={() => setPannello({ tipo: "cronaca" })}>
          Cronaca
        </Tasto>
        <Tasto icona={<Timer className="h-5 w-5" />} onClick={() => setPannello({ tipo: "minuti" })}>
          Minuti
        </Tasto>
        <Tasto icona={<NotebookPen className="h-5 w-5" />} onClick={() => setPannello({ tipo: "nota", persona: null })}>
          Nota
        </Tasto>
        <Tasto icona={<LayoutGrid className="h-5 w-5" />} onClick={() => setPannello({ tipo: "cambio_modulo" })}>
          Cambia modulo
        </Tasto>
        <Tasto icona={<Users className="h-5 w-5" />} onClick={() => setPannello({ tipo: "modulo_avversario" })}>
          Modulo avversario
        </Tasto>
        <Tasto icona={<IconaMaglia colore={maglie.noi} className="h-5 w-5" />} onClick={() => setPannello({ tipo: "maglie" })}>
          Maglie
        </Tasto>
        <Tasto
          icona={<Undo2 className="h-5 w-5" />}
          disabled={!ultimoAnnullabile}
          onClick={() => {
            if (ultimoAnnullabile && confirm(`Annullare: ${descrivi(ultimoAnnullabile, nome)}?`)) modifica(ultimoAnnullabile.id, { annullato: true });
          }}
        >
          Annulla ultimo
        </Tasto>
      </div>

      {/* ---------------- Pannelli ---------------- */}
      {pannello?.tipo === "giocatore" ? (
        <Foglio titolo={nome(pannello.persona)} onChiudi={() => setPannello(null)}>
          {stato.espulsi.has(pannello.persona) ? (
            <p className="mb-3 flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
              <IconaCartellino tipo={stato.espulsi.get(pannello.persona) === "doppio_giallo" ? "doppio" : "rosso"} className="h-5 w-5" />
              Espulso{stato.espulsi.get(pannello.persona) === "doppio_giallo" ? " per doppia ammonizione" : " (rosso diretto)"}: resta in campo sbiadito.
            </p>
          ) : null}
          <div className="grid grid-cols-3 gap-2">
            {!stato.espulsi.has(pannello.persona) ? (
              <>
                <Azione
                  icona={<IconaPallone className="h-7 w-7" />}
                  onClick={() => {
                    const e = evento("gol", { persona_id: pannello.persona });
                    setPannello({ tipo: "assist", evento: e.id, marcatore: pannello.persona });
                  }}
                >
                  Gol
                </Azione>
                <Azione
                  icona={<IconaAutogol className="h-7 w-7" />}
                  onClick={() => {
                    const e = evento("gol_subito", { persona_id: pannello.persona, dettagli: { autogol: true } });
                    dettagliGol(e, false);
                  }}
                >
                  Autogol
                </Azione>
                <Azione icona={<IconaCambio className="h-7 w-7" />} disabled={limiteCambi || disponibili.length === 0} onClick={() => setPannello({ tipo: "cambio", esce: pannello.persona })}>
                  Cambio
                </Azione>
                <Azione icona={<IconaCartellino tipo="giallo" className="h-7 w-7" />} onClick={() => cartellino("giallo", { persona_id: pannello.persona }, nome(pannello.persona), MOTIVI_GIALLO)}>
                  Giallo
                </Azione>
                <Azione icona={<IconaCartellino tipo="rosso" className="h-7 w-7" />} onClick={() => cartellino("rosso", { persona_id: pannello.persona }, nome(pannello.persona), MOTIVI_ROSSO)}>
                  Rosso
                </Azione>
                <Azione
                  icona={<HeartPulse className="h-7 w-7 text-rose-600" />}
                  onClick={() => {
                    const e = evento("infortunio", { persona_id: pannello.persona });
                    setPannello({
                      tipo: "dettagli",
                      evento: e.id,
                      titolo: `Infortunio di ${nome(pannello.persona)}`,
                      gruppi: DETTAGLI_INFORTUNIO,
                      poi: { tipo: "cambio", esce: pannello.persona, motivo: "Infortunio" },
                    });
                  }}
                >
                  Infortunio
                </Azione>
                <Azione icona={<IconaRigoreSbagliato className="h-7 w-7" />} onClick={() => setPannello({ tipo: "esito_rigore", persona: pannello.persona })}>
                  Rigore sbagliato
                </Azione>
                {pannello.persona === portiereNostro ? (
                  <Azione icona={<IconaRigoreParato className="h-7 w-7" />} onClick={() => setPannello({ tipo: "rigore_parato", portiere: pannello.persona })}>
                    Rigore parato
                  </Azione>
                ) : null}
                <Azione icona={<ArrowLeftRight className="h-7 w-7 text-sky-700" />} onClick={() => setPannello({ tipo: "scambio", persona: pannello.persona })}>
                  Scambia posto
                </Azione>
              </>
            ) : null}
            <Azione
              icona={<IconaMaglia colore={maglie.noi} className="h-7 w-7" />}
              onClick={() => setPannello({ tipo: "numero_nostro", persona: pannello.persona, poi: { tipo: "giocatore", persona: pannello.persona } })}
            >
              Numero
            </Azione>
            <Azione icona={<NotebookPen className="h-7 w-7 text-slate-600" />} onClick={() => setPannello({ tipo: "nota", persona: pannello.persona })}>
              Nota
            </Azione>
          </div>
        </Foglio>
      ) : null}

      {pannello?.tipo === "avversario" ? (
        <Foglio titolo={`${partita.avversario} · ${pannello.numero}${cognomeAvv(pannello.numero) ? ` ${cognomeAvv(pannello.numero)}` : ""}`} onChiudi={() => setPannello(null)}>
          <div className="grid grid-cols-3 gap-2">
            <Azione
              icona={<IconaPallone className="h-7 w-7" />}
              onClick={() => {
                const e = evento("gol_subito", { dettagli: { numero: pannello.numero } });
                dettagliGol(e, false);
              }}
            >
              Gol
            </Azione>
            <Azione
              icona={<IconaCartellino tipo="giallo" className="h-7 w-7" />}
              onClick={() => cartellino("giallo", { dettagli: { avversario: true, numero: pannello.numero } }, `${pannello.numero} avversario`, MOTIVI_GIALLO)}
            >
              Giallo
            </Azione>
            <Azione
              icona={<IconaCartellino tipo="rosso" className="h-7 w-7" />}
              onClick={() => cartellino("rosso", { dettagli: { avversario: true, numero: pannello.numero } }, `${pannello.numero} avversario`, MOTIVI_ROSSO)}
            >
              Rosso
            </Azione>
            <Azione icona={<IconaRigoreSbagliato className="h-7 w-7" />} onClick={() => setPannello({ tipo: "esito_rigore", numero: pannello.numero })}>
              Rigore sbagliato
            </Azione>
            <Azione icona={<IconaCambio className="h-7 w-7" />} onClick={() => setPannello({ tipo: "cambio_avversario", esce: pannello.numero })}>
              Cambio
            </Azione>
            <Azione
              icona={<IconaMaglia colore={maglie.loro} className="h-7 w-7" />}
              onClick={() => setPannello({ tipo: "numero_avversario", indice: avv.posti.findIndex((p) => p.numero === pannello.numero) })}
            >
              Cambia numero
            </Azione>
            <Azione
              icona={<NotebookPen className="h-7 w-7 text-slate-600" />}
              onClick={() => setPannello({ tipo: "nota", persona: null, dettagli: { avversario: true, numero: pannello.numero }, titolo: `Nota sul ${pannello.numero} avversario` })}
            >
              Nota
            </Azione>
          </div>
        </Foglio>
      ) : null}

      {pannello?.tipo === "staff" ? (
        <Foglio titolo={nome(pannello.persona)} onChiudi={() => setPannello(null)}>
          <div className="grid grid-cols-3 gap-2">
            <Azione icona={<IconaCartellino tipo="giallo" className="h-7 w-7" />} onClick={() => cartellino("giallo", { persona_id: pannello.persona, dettagli: { staff: true } }, nome(pannello.persona), MOTIVI_STAFF)}>
              Giallo
            </Azione>
            <Azione icona={<IconaCartellino tipo="rosso" className="h-7 w-7" />} onClick={() => cartellino("rosso", { persona_id: pannello.persona, dettagli: { staff: true } }, nome(pannello.persona), MOTIVI_STAFF)}>
              Rosso
            </Azione>
            <Azione icona={<NotebookPen className="h-7 w-7 text-slate-600" />} onClick={() => setPannello({ tipo: "nota", persona: pannello.persona })}>
              Nota
            </Azione>
          </div>
        </Foglio>
      ) : null}

      {pannello?.tipo === "staff_avversario" ? (
        <FoglioStaffAvversario
          onChiudi={() => setPannello(null)}
          onCartellino={(ruolo, tipo) => cartellino(tipo, { dettagli: { avversario: true, staff: ruolo } }, `${ruolo.toLowerCase()} avversario`, MOTIVI_STAFF)}
        />
      ) : null}

      {pannello?.tipo === "gol_nostro" ? (
        <Foglio titolo="Chi ha segnato?" onChiudi={() => setPannello(null)}>
          <ElencoScelta
            voci={campo.map((id) => ({ id, testo: nome(id) }))}
            onScegli={(id) => {
              const e = evento("gol", { persona_id: id });
              setPannello({ tipo: "assist", evento: e.id, marcatore: id });
            }}
          />
          <button
            type="button"
            onClick={() => {
              const e = evento("gol", { dettagli: { autogol_avversario: true } });
              dettagliGol(e, true);
            }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 py-3 text-sm font-semibold"
          >
            <IconaAutogol className="h-5 w-5" /> Autogol dell&apos;avversario
          </button>
        </Foglio>
      ) : null}

      {pannello?.tipo === "assist" ? (
        <Foglio titolo="Gol! · chi ha fatto l'assist?" onChiudi={() => setPannello(null)}>
          <ElencoScelta
            icona={<IconaScarpino className="h-5 w-5" />}
            voci={campo.filter((id) => id !== pannello.marcatore).map((id) => ({ id, testo: nome(id) }))}
            onScegli={(id) => {
              modifica(pannello.evento, { persona2_id: id });
              setPannello({ tipo: "dettagli", evento: pannello.evento, titolo: "Com'è nato il gol?", gruppi: DETTAGLI_GOL });
            }}
          />
          <button
            type="button"
            onClick={() => setPannello({ tipo: "dettagli", evento: pannello.evento, titolo: "Com'è nato il gol?", gruppi: DETTAGLI_GOL })}
            className="mt-3 w-full rounded-xl border border-slate-300 py-3 text-sm font-semibold"
          >
            Nessun assist
          </button>
        </Foglio>
      ) : null}

      {pannello?.tipo === "gol_subito" ? (
        <Foglio titolo="Gol subito · chi ha segnato?" onChiudi={() => setPannello(null)}>
          <div className="grid grid-cols-4 gap-2">
            {numeriAvv.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => dettagliGol(evento("gol_subito", { dettagli: { numero: n } }), false)}
                className="flex h-14 items-center justify-center rounded-xl border border-slate-300 text-xl font-black"
                style={{ backgroundColor: maglie.loro, color: testoSu(maglie.loro) }}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => dettagliGol(evento("gol_subito"), false)} className="min-h-12 rounded-xl border border-slate-300 text-sm font-semibold">
              Non so chi
            </button>
            <button
              type="button"
              onClick={() => setPannello({ tipo: "autogol_nostro" })}
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-red-300 text-sm font-semibold text-red-800"
            >
              <IconaAutogol className="h-5 w-5" /> Autogol nostro
            </button>
          </div>
        </Foglio>
      ) : null}

      {pannello?.tipo === "autogol_nostro" ? (
        <Foglio titolo="Autogol · di chi?" onChiudi={() => setPannello(null)}>
          <ElencoScelta
            icona={<IconaAutogol className="h-5 w-5" />}
            voci={campo.map((id) => ({ id, testo: nome(id) }))}
            onScegli={(id) => dettagliGol(evento("gol_subito", { persona_id: id, dettagli: { autogol: true } }), false)}
          />
        </Foglio>
      ) : null}

      {pannello?.tipo === "dettagli" ? (
        <FoglioDettagli
          key={pannello.evento}
          titolo={pannello.titolo}
          gruppi={pannello.gruppi}
          onChiudi={() => setPannello(null)}
          onSalva={(dettagli) => {
            const e = eventi.find((x) => x.id === pannello.evento);
            if (e) modifica(e.id, { dettagli: { ...e.dettagli, ...dettagli } });
            // infortunio con uscita: si passa subito al cambio
            if (pannello.poi && dettagli.esito === "Deve uscire" && disponibili.length && !limiteCambi) setPannello(pannello.poi);
            else setPannello(null);
          }}
        />
      ) : null}

      {pannello?.tipo === "motivo" ? (
        <Foglio titolo={pannello.titolo} onChiudi={() => setPannello(null)}>
          <div className="flex flex-wrap gap-2">
            {pannello.voci.map((v) => (
              <Chip
                key={v}
                attivo={false}
                onClick={() => {
                  const e = eventi.find((x) => x.id === pannello.evento);
                  if (e) modifica(e.id, { dettagli: { ...e.dettagli, motivo: v } });
                  setPannello(null);
                }}
              >
                {v}
              </Chip>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <BottoneGrande onClick={() => setPannello(null)}>Salta</BottoneGrande>
            <BottoneGrande
              onClick={() => {
                modifica(pannello.evento, { annullato: true });
                setPannello(null);
              }}
            >
              <span className="text-sm text-red-700">{pannello.annulla}</span>
            </BottoneGrande>
          </div>
        </Foglio>
      ) : null}

      {pannello?.tipo === "cambio" ? (
        <Foglio titolo={`Esce ${nome(pannello.esce)} · chi entra?`} onChiudi={() => setPannello(null)}>
          <ElencoScelta icona={<IconaFreccia verso="entra" className="h-5 w-5" />} voci={disponibili.map((id) => ({ id, testo: nome(id) }))} onScegli={(id) => cambia(pannello.esce, id, pannello.motivo)} />
        </Foglio>
      ) : null}

      {pannello?.tipo === "entra" ? (
        <Foglio titolo={`Entra ${nome(pannello.entra)} · chi esce?`} onChiudi={() => setPannello(null)}>
          <ElencoScelta icona={<IconaFreccia verso="esce" className="h-5 w-5" />} voci={campo.map((id) => ({ id, testo: nome(id) }))} onScegli={(id) => cambia(id, pannello.entra)} />
        </Foglio>
      ) : null}

      {pannello?.tipo === "cambio_avversario" || pannello?.tipo === "numero_avversario" ? (
        <FoglioNumero
          titolo={
            pannello.tipo === "cambio_avversario"
              ? `Esce il ${pannello.esce} · numero di chi entra`
              : avv.posti[pannello.indice]?.numero != null
                ? `Nuovo numero per il ${avv.posti[pannello.indice].numero}`
                : "Numero di maglia dell'avversario"
          }
          scelte={stato.avversario.distinta
            .filter((d) => !avv.posti.some((p) => p.numero === d.numero))
            .map((d) => ({ numero: d.numero, testo: d.cognome }))}
          occupati={avv.posti
            .filter((_, i) => pannello.tipo !== "numero_avversario" || i !== pannello.indice)
            .map((p) => p.numero)
            .filter((n): n is number => n !== null)}
          onChiudi={() => setPannello(null)}
          onScegli={(n) => {
            if (pannello.tipo === "cambio_avversario") {
              if (!stato.avversario.posti.length) salvaAvversario(avv.modulo, avv.posti);
              setTimeout(() => evento("sostituzione", { dettagli: { avversario: true, esce: pannello.esce, entra: n } }), 10);
            } else {
              salvaAvversario(
                avv.modulo,
                avv.posti.map((p, i) => (i === pannello.indice ? { ...p, numero: n } : p)),
              );
            }
            setPannello(null);
          }}
        />
      ) : null}

      {pannello?.tipo === "esito_rigore" ? (
        <Foglio
          titolo={`Rigore sbagliato da ${pannello.persona ? nome(pannello.persona) : `${pannello.numero}${cognomeAvv(pannello.numero) ? ` ${cognomeAvv(pannello.numero)}` : ""} avversario`} · com'è finito?`}
          onChiudi={() => setPannello(null)}
        >
          <div className="grid grid-cols-3 gap-2">
            {ESITI_RIGORE.map((esito) => (
              <Azione
                key={esito}
                icona={esito === "Parato" ? <IconaRigoreParato className="h-7 w-7" /> : <IconaRigoreSbagliato className="h-7 w-7" />}
                onClick={() => {
                  if (pannello.persona) evento("rigore_sbagliato", { persona_id: pannello.persona, dettagli: { esito } });
                  else if (esito === "Parato" && portiereNostro)
                    // parato dal nostro portiere: conta per lui
                    evento("rigore_parato", { persona_id: portiereNostro, dettagli: { avversario: true, numero: pannello.numero } });
                  else evento("rigore_sbagliato", { dettagli: { avversario: true, numero: pannello.numero, esito } });
                  setPannello(null);
                }}
              >
                {esito}
              </Azione>
            ))}
          </div>
        </Foglio>
      ) : null}

      {pannello?.tipo === "rigore_parato" ? (
        <FoglioNumero
          titolo={`Rigore parato da ${nome(pannello.portiere)} · chi l'ha calciato?`}
          scelte={avv.posti
            .filter((p) => p.numero !== null)
            .map((p) => ({ numero: p.numero as number, testo: cognomeAvv(p.numero) }))}
          occupati={[]}
          salta="Non so chi"
          onChiudi={() => setPannello(null)}
          onScegli={(n) => {
            evento("rigore_parato", { persona_id: pannello.portiere, dettagli: n >= 0 ? { avversario: true, numero: n } : { avversario: true } });
            setPannello(null);
          }}
        />
      ) : null}

      {pannello?.tipo === "minuto" ? (
        <FoglioMinuto
          evento={stato.validi.find((e) => e.id === pannello.evento)}
          descrizione={(e) => descrivi(e, nome)}
          tempi={Math.max(stato.tempoCorrente, stato.tempiGiocati, 1)}
          dalPrimo={puoDalPrimo}
          onDalPrimo={(e) => {
            dalPrimo(e);
            setPannello(null);
          }}
          onSalva={(e, tempo, minuto) => {
            alMinuto(e, tempo, minuto);
            setPannello(null);
          }}
          onChiudi={() => setPannello(null)}
        />
      ) : null}

      {eventoUltimo && !pannello ? (
        <BarraMinuto
          evento={eventoUltimo}
          descrizione={descrivi(eventoUltimo, nome)}
          dalPrimo={puoDalPrimo(eventoUltimo)}
          onIndietro={(sec) => indietro(eventoUltimo, sec)}
          onDalPrimo={() => dalPrimo(eventoUltimo)}
          onModifica={() => setPannello({ tipo: "minuto", evento: eventoUltimo.id })}
          onChiudi={() => setUltimo(null)}
        />
      ) : null}

      {pannello?.tipo === "cambio_modulo" ? (
        <FoglioCambioModulo
          formato={partita.giocatori_per_parte}
          preferiti={preferiti}
          modulo={stato.modulo ?? ""}
          posti={stato.posti}
          misure={misure}
          maglie={maglie}
          numero={(id) => {
            const c = perId.get(id);
            return c?.numero != null ? String(c.numero) : "?";
          }}
          cognome={(id) => perId.get(id)?.cognome ?? ""}
          espulso={(id) => stato.espulsi.has(id)}
          onChiudi={() => setPannello(null)}
          onConferma={(modulo, posti) => {
            evento("formazione", { dettagli: { modulo, posti, cambio_modulo: true } });
            setPannello(null);
          }}
        />
      ) : null}

      {pannello?.tipo === "modulo_avversario" ? (
        <Foglio titolo={`Modulo di ${partita.avversario}`} onChiudi={() => setPannello(null)}>
          <button
            type="button"
            onClick={() => setPannello({ tipo: "distinta" })}
            className="mb-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-bold text-white"
          >
            <Camera className="h-5 w-5" /> Formazione avversaria: numeri e posizioni
          </button>
          <div className="flex flex-wrap gap-1.5">
            {moduliPer(partita.giocatori_per_parte).map((m) => (
              <TastoModulo
                key={m.nome}
                nome={m.nome}
                attivo={avv.modulo === m.nome}
                onClick={() => {
                  // i numeri restano, nell'ordine dei posti
                  const a = postiAvversario(partita.giocatori_per_parte, m.nome, avv.posti.map((p) => p.numero));
                  salvaAvversario(a.modulo, a.posti.map((p, i) => ({ ...p, entrato: avv.posti[i]?.entrato })));
                  setPannello(null);
                }}
              />
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">Tocca un avversario sul campo per scrivere il suo numero, segnare un gol, un cartellino o un cambio.</p>
        </Foglio>
      ) : null}

      {pannello?.tipo === "maglie" ? (
        <FoglioMaglie maglie={maglie} avversario={partita.avversario} noi={nomeNoi} onCambia={salvaMaglie} onChiudi={() => setPannello(null)} />
      ) : null}

      {pannello?.tipo === "scambio" ? (
        <Foglio titolo={`${nome(pannello.persona)} scambia con…`} onChiudi={() => setPannello(null)}>
          <ElencoScelta
            voci={campo.filter((id) => id !== pannello.persona).map((id) => ({ id, testo: nome(id) }))}
            onScegli={(id) => {
              evento("scambio", { persona_id: pannello.persona, persona2_id: id });
              setPannello(null);
            }}
          />
        </Foglio>
      ) : null}

      {pannello?.tipo === "nota" ? (
        <Nota
          titolo={pannello.titolo ?? (pannello.persona ? `Nota su ${nome(pannello.persona)}` : "Nota di squadra")}
          onChiudi={() => setPannello(null)}
          onSalva={(testo) => {
            evento("nota", { persona_id: pannello.persona, dettagli: { ...(pannello.dettagli ?? {}), testo } });
            setPannello(null);
          }}
        />
      ) : null}

      {pannello?.tipo === "cronaca" ? (
        <Foglio titolo="Cronaca" onChiudi={() => setPannello(null)}>
          <Cronaca
            eventi={stato.validi}
            nome={nome}
            onAnnulla={(e) => {
              if (confirm(`Annullare: ${descrivi(e, nome)}?`)) modifica(e.id, { annullato: true });
            }}
            onMinuto={(e) => setPannello({ tipo: "minuto", evento: e.id })}
          />
        </Foglio>
      ) : null}

      {pannello?.tipo === "minuti" ? (
        <Foglio titolo="Minuti giocati" onChiudi={() => setPannello(null)}>
          <TabellaMinuti
            righe={convocati
              .map((c) => ({
                id: c.id,
                minuti: Math.round((stato.secondiGiocati.get(c.id) ?? 0) / 60),
                inCampo: campo.includes(c.id),
              }))
              .sort((a, b) => b.minuti - a.minuti)}
            nome={nome}
          />
        </Foglio>
      ) : null}
      {foglioNumeri}
      {foglioDistinta}
    </Guscio>
  );
}

// ---------------------------------------------------------------------
// Pezzi della schermata di gioco
// ---------------------------------------------------------------------

function SceltaVista({ vista, onVista, maglie }: { vista: VistaSquadre; onVista: (v: VistaSquadre) => void; maglie: { noi: string; loro: string } }) {
  const voci: { v: VistaSquadre; testo: string; colori: string[] }[] = [
    { v: "noi", testo: "Noi", colori: [maglie.noi] },
    { v: "entrambe", testo: "Entrambe", colori: [maglie.noi, maglie.loro] },
    { v: "loro", testo: "Avversari", colori: [maglie.loro] },
  ];
  return (
    <div className="mb-2 grid grid-cols-3 gap-1 rounded-xl bg-slate-200 p-1">
      {voci.map((x) => (
        <button
          key={x.v}
          type="button"
          aria-pressed={vista === x.v}
          onClick={() => onVista(x.v)}
          className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-bold ${vista === x.v ? "bg-white text-slate-900 shadow" : "text-slate-600"}`}
        >
          <span className="flex">
            {x.colori.map((c, i) => (
              <span key={i} className={`h-3 w-3 rounded-full border border-slate-400 ${i ? "-ml-1" : ""}`} style={{ backgroundColor: c }} />
            ))}
          </span>
          {x.testo}
        </button>
      ))}
    </div>
  );
}

// Eventi col minuto modificabile
const CON_MINUTO = new Set<TipoEvento>([
  "gol",
  "gol_subito",
  "cartellino_giallo",
  "cartellino_rosso",
  "sostituzione",
  "scambio",
  "infortunio",
  "nota",
  "rigore_sbagliato",
  "rigore_parato",
  "formazione",
  "formazione_avversario",
]);

// Barra che compare dopo ogni evento: si sposta indietro il minuto in un tocco
function BarraMinuto({
  evento,
  descrizione,
  dalPrimo,
  onIndietro,
  onDalPrimo,
  onModifica,
  onChiudi,
}: {
  evento: Evento;
  descrizione: string;
  dalPrimo: boolean;
  onIndietro: (secondi: number) => void;
  onDalPrimo: () => void;
  onModifica: () => void;
  onChiudi: () => void;
}) {
  const quando = evento.dettagli.dal_primo_minuto ? "dal 1'" : evento.minuto !== null ? `${evento.tempo}°T ${evento.minuto}'` : "";
  const tasto = "min-h-9 rounded-lg bg-white/15 px-2.5 text-sm font-bold active:bg-white/30";
  return (
    <div className="fixed inset-x-2 bottom-2 z-30 rounded-2xl bg-slate-900 p-2.5 text-white shadow-2xl" style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}>
      <div className="mb-2 flex items-start gap-2">
        <span className="mt-0.5 shrink-0">
          <IconaEvento e={evento} />
        </span>
        <p className="min-w-0 flex-1 truncate text-sm">
          <b className="text-emerald-300">{quando}</b> · {descrizione}
        </p>
        <button type="button" onClick={onChiudi} aria-label="Chiudi" className="shrink-0 px-1 text-lg leading-none text-slate-400">
          ×
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {!evento.dettagli.dal_primo_minuto ? (
          <>
            <button type="button" className={tasto} onClick={() => onIndietro(30)}>
              −30″
            </button>
            <button type="button" className={tasto} onClick={() => onIndietro(60)}>
              −1′
            </button>
          </>
        ) : null}
        <button type="button" className={tasto} onClick={onModifica}>
          Modifica minuto
        </button>
        {dalPrimo && !evento.dettagli.dal_primo_minuto ? (
          <button type="button" className={`${tasto} bg-emerald-600`} onClick={onDalPrimo}>
            Dal 1° minuto
          </button>
        ) : null}
      </div>
    </div>
  );
}

// Scelta manuale di tempo e minuto di un evento
function FoglioMinuto({
  evento,
  descrizione,
  tempi,
  dalPrimo,
  onDalPrimo,
  onSalva,
  onChiudi,
}: {
  evento: Evento | undefined;
  descrizione: (e: Evento) => string;
  tempi: number;
  dalPrimo: (e: Evento) => boolean;
  onDalPrimo: (e: Evento) => void;
  onSalva: (e: Evento, tempo: number, minuto: number) => void;
  onChiudi: () => void;
}) {
  const [tempo, setTempo] = useState(evento?.tempo ?? 1);
  const [minuto, setMinuto] = useState(evento?.minuto ?? 1);
  if (!evento) return null;
  return (
    <Foglio titolo="Minuto dell'evento" onChiudi={onChiudi}>
      <p className="mb-3 text-sm text-slate-600">{descrizione(evento)}</p>
      {tempi > 1 ? (
        <div className="mb-3 flex gap-1.5">
          {Array.from({ length: tempi }, (_, i) => i + 1).map((t) => (
            <Chip key={t} attivo={tempo === t} onClick={() => setTempo(t)}>
              {t}° tempo
            </Chip>
          ))}
        </div>
      ) : null}
      <div className="flex items-center justify-center gap-2">
        {[-5, -1].map((d) => (
          <button key={d} type="button" onClick={() => setMinuto((m) => Math.max(1, m + d))} className="min-h-12 w-12 rounded-xl border border-slate-300 bg-white font-bold">
            {d}
          </button>
        ))}
        <input
          value={minuto}
          inputMode="numeric"
          aria-label="Minuto"
          onChange={(e) => setMinuto(Math.max(1, Math.min(99, Number(e.target.value.replace(/\D/g, "")) || 1)))}
          className="w-20 rounded-xl border border-slate-300 py-2 text-center text-3xl font-black tabular-nums"
        />
        {[1, 5].map((d) => (
          <button key={d} type="button" onClick={() => setMinuto((m) => Math.min(99, m + d))} className="min-h-12 w-12 rounded-xl border border-slate-300 bg-white font-bold">
            +{d}
          </button>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        <BottoneGrande tono="verde" onClick={() => onSalva(evento, tempo, minuto)}>
          Salva: {tempo}° tempo, {minuto}&apos;
        </BottoneGrande>
        {dalPrimo(evento) ? <BottoneGrande onClick={() => onDalPrimo(evento)}>Vale dal 1° minuto</BottoneGrande> : null}
      </div>
    </Foglio>
  );
}

function NomeSquadra({ nome, colore, destra = false }: { nome: string; colore: string; destra?: boolean }) {
  return (
    <p className={`flex min-w-0 flex-1 items-center gap-1.5 text-sm font-bold leading-tight ${destra ? "flex-row-reverse text-right" : ""}`}>
      <IconaMaglia colore={colore} className="h-5 w-5" />
      <span className="line-clamp-2">{nome}</span>
    </p>
  );
}


function Segni({
  gol,
  assist,
  autogol,
  rigoriSbagliati,
  rigoriParati,
  cartellino,
}: {
  gol?: number;
  assist?: number;
  autogol?: number;
  rigoriSbagliati?: number;
  rigoriParati?: number;
  cartellino?: "giallo" | "rosso" | "doppio";
}) {
  const rip = (n: number | undefined, f: (k: number) => React.ReactNode) => Array.from({ length: Math.min(n ?? 0, 4) }, (_, k) => f(k));
  return (
    <>
      {rip(gol, (k) => <IconaPallone key={`g${k}`} className="h-4 w-4" titolo="Gol" />)}
      {rip(assist, (k) => <IconaScarpino key={`a${k}`} className="h-4 w-4" titolo="Assist" />)}
      {rip(autogol, (k) => <IconaAutogol key={`u${k}`} className="h-4 w-4" titolo="Autogol" />)}
      {rip(rigoriSbagliati, (k) => <IconaRigoreSbagliato key={`rs${k}`} className="h-4 w-4" titolo="Rigore sbagliato" />)}
      {rip(rigoriParati, (k) => <IconaRigoreParato key={`rp${k}`} className="h-4 w-4" titolo="Rigore parato" />)}
      {cartellino ? <IconaCartellino tipo={cartellino} className="h-4 w-4" titolo={cartellino === "giallo" ? "Ammonito" : "Espulso"} /> : null}
    </>
  );
}

function BottoneIcona({ icona, tono, onClick, children }: { icona: React.ReactNode; tono: "verde" | "rosso"; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl px-3 text-base font-bold text-white active:scale-[0.98] ${tono === "verde" ? "bg-emerald-700" : "bg-red-600"}`}
    >
      <span className="rounded-full bg-white/90 p-0.5">{icona}</span>
      {children}
    </button>
  );
}

function Tasto({ icona, onClick, disabled, children }: { icona: React.ReactNode; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border border-slate-300 bg-white px-1 text-xs font-bold leading-tight text-slate-800 active:bg-slate-100 disabled:opacity-40"
    >
      {icona}
      {children}
    </button>
  );
}

// Tasto grande di un'azione su un giocatore, con l'icona sopra
function Azione({ icona, onClick, disabled, children }: { icona: React.ReactNode; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-300 bg-white px-1 text-sm font-bold text-slate-900 active:scale-[0.97] active:bg-slate-100 disabled:opacity-40"
    >
      {icona}
      {children}
    </button>
  );
}

function FoglioDettagli({
  titolo,
  gruppi,
  onChiudi,
  onSalva,
}: {
  titolo: string;
  gruppi: Gruppo[];
  onChiudi: () => void;
  onSalva: (d: Record<string, string | null>) => void;
}) {
  const [scelte, setScelte] = useState<Record<string, string | null>>({});
  return (
    <Foglio titolo={`${titolo} (facoltativo)`} onChiudi={onChiudi}>
      {gruppi.map((g) => (
        <div key={g.chiave} className="mb-3">
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">{g.titolo}</p>
          <div className="flex flex-wrap gap-1.5">
            {g.voci.map((v) => (
              <Chip key={v} attivo={scelte[g.chiave] === v} onClick={() => setScelte({ ...scelte, [g.chiave]: scelte[g.chiave] === v ? null : v })}>
                {v}
              </Chip>
            ))}
          </div>
        </div>
      ))}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <BottoneGrande onClick={onChiudi}>Salta</BottoneGrande>
        <BottoneGrande tono="verde" onClick={() => onSalva(scelte)}>
          Salva
        </BottoneGrande>
      </div>
    </Foglio>
  );
}

function FoglioStaffAvversario({ onChiudi, onCartellino }: { onChiudi: () => void; onCartellino: (ruolo: string, tipo: "giallo" | "rosso") => void }) {
  const [ruolo, setRuolo] = useState(RUOLI_STAFF_AVVERSARIO[0]);
  return (
    <Foglio titolo="Staff avversario" onChiudi={onChiudi}>
      <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Chi</p>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {RUOLI_STAFF_AVVERSARIO.map((r) => (
          <Chip key={r} attivo={ruolo === r} onClick={() => setRuolo(r)}>
            {r}
          </Chip>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Azione icona={<IconaCartellino tipo="giallo" className="h-7 w-7" />} onClick={() => onCartellino(ruolo, "giallo")}>
          Giallo
        </Azione>
        <Azione icona={<IconaCartellino tipo="rosso" className="h-7 w-7" />} onClick={() => onCartellino(ruolo, "rosso")}>
          Rosso
        </Azione>
      </div>
    </Foglio>
  );
}

// Tastierino per il numero di maglia di un avversario
function FoglioNumero({
  titolo,
  occupati,
  onChiudi,
  onScegli,
  avviso = "Numero già in campo.",
  scelte = [],
  salta,
}: {
  titolo: string;
  occupati: number[];
  onChiudi: () => void;
  onScegli: (n: number) => void;
  avviso?: string;
  scelte?: { numero: number; testo: string }[];
  salta?: string; // tasto per andare avanti senza numero (onScegli(-1))
}) {
  const [testo, setTesto] = useState("");
  const n = Number(testo);
  const valido = testo !== "" && Number.isInteger(n) && n >= 0 && n <= 99 && !occupati.includes(n);
  return (
    <Foglio titolo={titolo} onChiudi={onChiudi}>
      {scelte.length ? (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {scelte.map((c) => (
            <button key={c.numero} type="button" onClick={() => onScegli(c.numero)} className="min-h-10 rounded-full border border-slate-300 bg-white px-3 text-sm font-semibold">
              <b>{c.numero}</b> {c.testo}
            </button>
          ))}
        </div>
      ) : null}
      {salta ? (
        <button type="button" onClick={() => onScegli(-1)} className="mb-3 min-h-10 w-full rounded-xl border border-dashed border-slate-400 text-sm font-semibold text-slate-600">
          {salta}
        </button>
      ) : null}
      <p className="mb-3 text-center text-5xl font-black tabular-nums">{testo || "–"}</p>
      {testo !== "" && occupati.includes(n) ? <p className="mb-2 text-center text-xs font-semibold text-amber-700">{avviso}</p> : null}
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"].map((t) => (
          <button
            key={t}
            type="button"
            disabled={t === "OK" && !valido}
            onClick={() => {
              if (t === "⌫") setTesto(testo.slice(0, -1));
              else if (t === "OK") onScegli(n);
              else if (testo.length < 2) setTesto(testo === "0" ? t : testo + t);
            }}
            className={`min-h-14 rounded-2xl text-xl font-black disabled:opacity-40 ${t === "OK" ? "bg-emerald-700 text-white" : "border border-slate-300 bg-white"}`}
          >
            {t}
          </button>
        ))}
      </div>
    </Foglio>
  );
}

function FoglioMaglie({
  maglie,
  noi,
  avversario,
  onCambia,
  onChiudi,
}: {
  maglie: { noi: string; loro: string };
  noi: string;
  avversario: string;
  onCambia: (m: { noi: string; loro: string }) => void;
  onChiudi: () => void;
}) {
  const riga = (chi: "noi" | "loro", titolo: string) => (
    <div className="mb-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-bold">
        <IconaMaglia colore={maglie[chi]} className="h-6 w-6" />
        {titolo}
      </p>
      <div className="flex flex-wrap gap-2">
        {COLORI_MAGLIA.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onCambia({ ...maglie, [chi]: c })}
            aria-label={`Colore ${c}`}
            aria-pressed={maglie[chi] === c}
            className={`h-10 w-10 rounded-full border-2 border-slate-300 ${maglie[chi] === c ? "ring-2 ring-slate-900 ring-offset-2" : ""}`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
    </div>
  );
  return (
    <Foglio titolo="Colore delle maglie" onChiudi={onChiudi}>
      {riga("noi", noi)}
      {riga("loro", avversario)}
    </Foglio>
  );
}
// ---------------------------------------------------------------------
// Componenti di supporto
// ---------------------------------------------------------------------

function Guscio({
  attivitaId,
  inAttesa,
  errore,
  children,
}: {
  attivitaId: string;
  inAttesa: number;
  errore: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto min-h-screen max-w-md bg-slate-50 px-3 pb-16">
      <div className="flex items-center justify-between py-2 text-sm">
        <Link href={`/partite/${attivitaId}`} className="font-semibold text-emerald-700">
          ← Partita
        </Link>
        <span className="flex items-center gap-1.5 text-xs text-slate-500">
          <span className={`h-2.5 w-2.5 rounded-full ${inAttesa > 0 ? "bg-amber-400" : "bg-emerald-500"}`} />
          {inAttesa > 0 ? `${inAttesa} da inviare` : "Salvato"}
        </span>
      </div>
      {errore ? <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{errore}</p> : null}
      {children}
    </div>
  );
}

function ElencoScelta({ voci, onScegli, icona }: { voci: { id: string; testo: string }[]; onScegli: (id: string) => void; icona?: React.ReactNode }) {
  if (voci.length === 0) return <p className="text-sm text-slate-500">Nessun giocatore disponibile.</p>;
  return (
    <div className="grid grid-cols-2 gap-2">
      {voci.map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => onScegli(v.id)}
          className="flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-left text-sm font-semibold active:bg-slate-100"
        >
          {icona}
          {v.testo}
        </button>
      ))}
    </div>
  );
}

function Chip({ attivo, onClick, children }: { attivo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-10 shrink-0 whitespace-nowrap rounded-full border px-3 text-sm font-semibold ${
        attivo ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700"
      }`}
    >
      {children}
    </button>
  );
}

function Nota({ titolo, onChiudi, onSalva }: { titolo: string; onChiudi: () => void; onSalva: (t: string) => void }) {
  const [testo, setTesto] = useState("");
  return (
    <Foglio titolo={titolo} onChiudi={onChiudi}>
      <textarea
        autoFocus
        value={testo}
        onChange={(e) => setTesto(e.target.value)}
        rows={4}
        className="w-full rounded-xl border border-slate-300 p-3 text-base"
        placeholder="Scrivi la nota…"
      />
      <div className="mt-3">
        <BottoneGrande tono="verde" disabled={testo.trim() === ""} onClick={() => onSalva(testo.trim())}>
          Salva nota
        </BottoneGrande>
      </div>
    </Foglio>
  );
}

function descrivi(e: Evento, nome: (id: string | null) => string): string {
  const d = e.dettagli as Record<string, string | number | boolean | null | undefined>;
  const come = [d.azione, d.conclusione, d.tiro, d.zona].filter((v) => typeof v === "string" && v).join(", ");
  const extra = come ? ` (${come})` : "";
  const perche = typeof d.motivo === "string" && d.motivo ? ` · ${d.motivo}` : "";
  const chiAvv = typeof d.numero === "number" ? `il ${d.numero} avversario` : typeof d.staff === "string" ? `${d.staff.toLowerCase()} avversario` : "avversario";
  switch (e.tipo) {
    case "inizio_tempo":
      return `Inizio ${e.tempo}° tempo`;
    case "fine_tempo":
      return `Fine ${e.tempo}° tempo`;
    case "fine_partita":
      return "Fine partita";
    case "gol":
      return d.autogol_avversario
        ? `Gol (autogol avversario)${extra}`
        : `Gol di ${nome(e.persona_id)}${e.persona2_id ? `, assist ${nome(e.persona2_id)}` : ""}${extra}`;
    case "gol_subito":
      if (d.autogol) return `Autogol di ${nome(e.persona_id)}${extra}`;
      return `Gol subito${typeof d.numero === "number" ? ` (segna il ${d.numero})` : ""}${extra}`;
    case "cartellino_giallo":
      return `Ammonizione a ${e.persona_id ? nome(e.persona_id) : chiAvv}${perche}`;
    case "cartellino_rosso":
      return `Espulsione di ${e.persona_id ? nome(e.persona_id) : chiAvv}${perche}`;
    case "sostituzione":
      if (d.avversario) return `Cambio avversario: esce il ${d.esce}, entra il ${d.entra}`;
      return `Esce ${nome(e.persona_id)}, entra ${nome(e.persona2_id)}${perche}`;
    case "scambio":
      return `Scambio di posizione: ${nome(e.persona_id)} e ${nome(e.persona2_id)}`;
    case "infortunio":
      return `Infortunio di ${nome(e.persona_id)}${[d.zona, d.esito].filter(Boolean).length ? ` (${[d.zona, d.esito].filter(Boolean).join(", ")})` : ""}`;
    case "nota":
      return `Nota${e.persona_id ? ` su ${nome(e.persona_id)}` : d.avversario ? ` sul ${d.numero} avversario` : ""}: ${d.testo ?? ""}`;
    case "formazione":
      return d.cambio_modulo ? `Cambio modulo: ${d.modulo ?? ""}${d.dal_primo_minuto ? " (dal 1')" : ""}` : `Formazione (${d.modulo ?? ""})`;
    case "formazione_avversario":
      return `Formazione avversaria: ${d.modulo ?? ""}${d.dal_primo_minuto ? " (dal 1')" : ""}`;
    case "rigore_sbagliato":
      return `Rigore sbagliato da ${e.persona_id ? nome(e.persona_id) : chiAvv}${d.esito ? ` (${String(d.esito).toLowerCase()})` : ""}`;
    case "rigore_parato":
      return `Rigore parato da ${nome(e.persona_id)}${typeof d.numero === "number" ? ` (calciato dal ${d.numero})` : ""}`;
  }
}

// Icona di un evento nella cronaca
function IconaEvento({ e }: { e: Evento }) {
  const c = "h-5 w-5";
  switch (e.tipo) {
    case "gol":
      return <IconaPallone className={c} />;
    case "gol_subito":
      return e.dettagli.autogol ? <IconaAutogol className={c} /> : <IconaPallone className={`${c} rounded-full ring-2 ring-red-500`} />;
    case "cartellino_giallo":
      return <IconaCartellino tipo="giallo" className={c} />;
    case "cartellino_rosso":
      return <IconaCartellino tipo="rosso" className={c} />;
    case "sostituzione":
      return <IconaCambio className={c} />;
    case "infortunio":
      return <HeartPulse className={`${c} text-rose-600`} />;
    case "nota":
      return <NotebookPen className={`${c} text-slate-500`} />;
    case "scambio":
      return <ArrowLeftRight className={`${c} text-sky-700`} />;
    case "formazione_avversario":
      return <Users className={`${c} text-slate-500`} />;
    case "formazione":
      return <LayoutGrid className={`${c} text-slate-600`} />;
    case "rigore_sbagliato":
      return <IconaRigoreSbagliato className={c} />;
    case "rigore_parato":
      return <IconaRigoreParato className={c} />;
    default:
      return <Whistle className={`${c} text-slate-500`} />;
  }
}

function Cronaca({
  eventi,
  nome,
  onAnnulla,
  onMinuto,
}: {
  eventi: Evento[];
  nome: (id: string | null) => string;
  onAnnulla?: (e: Evento) => void;
  onMinuto?: (e: Evento) => void;
}) {
  const visibili = eventi.filter((e) => e.tipo !== "formazione" || e.dettagli.cambio_modulo).reverse();
  if (visibili.length === 0) return <p className="text-sm text-slate-500">Nessun evento.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {visibili.map((e) => (
        <li key={e.id} className="flex items-start gap-3 py-2.5">
          <button
            type="button"
            disabled={!onMinuto || !CON_MINUTO.has(e.tipo)}
            onClick={() => onMinuto?.(e)}
            className="w-12 shrink-0 text-left text-sm font-bold tabular-nums text-slate-500 enabled:text-emerald-800 enabled:underline enabled:decoration-dotted"
          >
            {e.dettagli.dal_primo_minuto ? "1'" : e.minuto !== null ? `${e.minuto}'` : ""}
            <span className="block text-[10px] font-normal no-underline">{e.tempo}°T</span>
          </button>
          <IconaEvento e={e} />
          <span className="min-w-0 flex-1 text-sm">{descrivi(e, nome)}</span>
          {onAnnulla ? (
            <button type="button" onClick={() => onAnnulla(e)} className="text-xs font-semibold text-red-700">
              Annulla
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function TabellaMinuti({
  righe,
  nome,
}: {
  righe: { id: string; minuti: number; inCampo?: boolean }[];
  nome: (id: string) => string;
}) {
  return (
    <ul className="divide-y divide-slate-100">
      {righe.map((r) => (
        <li key={r.id} className="flex items-center justify-between py-2 text-sm">
          <span className="font-semibold">
            {nome(r.id)}
            {r.inCampo ? <span className="ml-2 text-xs font-normal text-emerald-700">in campo</span> : null}
          </span>
          <span className="tabular-nums text-slate-700">{r.minuti}&apos;</span>
        </li>
      ))}
    </ul>
  );
}

function Riepilogo({
  titolo,
  contesto,
  eventi,
  nome,
  minuti,
}: {
  titolo: string;
  contesto: string;
  eventi: Evento[];
  nome: (id: string | null) => string;
  minuti: { id: string; minuti: number }[];
}) {
  return (
    <div>
      <div className="rounded-2xl bg-slate-900 p-4 text-center text-white">
        <p className="text-xs uppercase tracking-wide text-slate-400">{contesto} · conclusa</p>
        <p className="mt-1 text-xl font-black">{titolo}</p>
      </div>
      <h2 className="mb-1 mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">Cronaca</h2>
      <div className="rounded-2xl border border-slate-200 bg-white px-3">
        <Cronaca eventi={eventi} nome={nome} />
      </div>
      <h2 className="mb-1 mt-5 text-xs font-bold uppercase tracking-wide text-slate-500">Minuti giocati</h2>
      <div className="rounded-2xl border border-slate-200 bg-white px-3">
        <TabellaMinuti righe={minuti} nome={nome} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// Preparazione della formazione
// Due modi: un modulo predefinito, oppure "Libero", con tutte le posizioni
// possibili sul campo da riempire a piacere. Si passa dall'uno all'altro
// senza perdere i giocatori già schierati.
// ---------------------------------------------------------------------
const LIBERO = "Libero";

function Preparazione({
  partita,
  convocati,
  postiSalvati,
  moduloSalvato,
  moduloAvversario,
  onModuloAvversario,
  onDistinta,
  distintaLetta,
  avversarioDefinito,
  daPianoGara,
  misure,
  maglie,
  onMaglie,
  onNumeri,
  onNumero,
  onInizia,
  titolo,
  contesto,
  preferitiIniziali,
  societaId,
  squadraId,
}: {
  partita: Partita;
  convocati: Convocato[];
  postiSalvati: PostoInCampo[];
  moduloSalvato: string | null;
  moduloAvversario: string;
  onModuloAvversario: (modulo: string) => void;
  onDistinta: () => void;
  distintaLetta: number;
  avversarioDefinito: boolean;
  daPianoGara: boolean;
  misure: Misure;
  maglie: { noi: string; loro: string };
  onMaglie: () => void;
  onNumeri: () => void;
  onNumero: (persona: string) => void;
  onInizia: (modulo: string, posti: PostoInCampo[]) => void;
  titolo: string;
  contesto: string;
  preferitiIniziali: Preferito[];
  societaId: string;
  squadraId: string;
}) {
  const massimo = partita.giocatori_per_parte;
  const moduli = moduliPer(massimo);
  const [preferiti, setPreferiti] = useState<Preferito[]>(preferitiIniziali);
  const [pannelloPreferiti, setPannelloPreferiti] = useState(false);
  const [nomeNuovo, setNomeNuovo] = useState("");
  const salvatoLibero = moduloSalvato?.startsWith(LIBERO) ?? false;
  const prefSalvato = preferitiIniziali.find((p) => p.nome === moduloSalvato && p.posti);
  const [scelta, setScelta] = useState<string>(() =>
    prefSalvato
      ? `pref:${prefSalvato.id}`
      : salvatoLibero
        ? LIBERO
        : (moduli.find((m) => m.nome === moduloSalvato)?.nome ?? moduli[0].nome),
  );
  const [posti, setPosti] = useState<PostoInCampo[]>(() => {
    if (prefSalvato?.posti && postiSalvati.length > 0) return postiSalvati;
    if (salvatoLibero) return ricollocaGiocatori(postiSalvati, GRIGLIA_LIBERA);
    const modulo = moduli.find((m) => m.nome === moduloSalvato) ?? moduli[0];
    // Una formazione salvata si riusa solo se ha il numero giusto di posti
    if (postiSalvati.length === massimo) return postiSalvati;
    return modulo.posti.map((p, i) => ({ ...p, persona_id: postiSalvati[i]?.persona_id ?? null }));
  });
  const [scelto, setScelto] = useState<number | null>(null);
  const [vista, setVista] = useState<VistaSquadre>("noi");
  const modAvv = moduloAvversario;
  const [avviso, setAvviso] = useState<string | null>(null);
  const perId = new Map(convocati.map((c) => [c.id, c]));
  const libero = scelta === LIBERO;

  const cambiaModulo = (nome: string) => {
    setAvviso(null);
    const pref = nome.startsWith("pref:") ? preferiti.find((p) => `pref:${p.id}` === nome) : undefined;
    if (pref?.posti) {
      setPosti(ricollocaGiocatori(posti, pref.posti));
    } else if (pref) {
      const m = moduli.find((x) => x.nome === pref.nome);
      if (m) setPosti(ricollocaGiocatori(posti, m.posti));
    } else if (nome === LIBERO) {
      setPosti(ricollocaGiocatori(posti, GRIGLIA_LIBERA));
    } else {
      const m = moduli.find((x) => x.nome === nome);
      if (m) setPosti(ricollocaGiocatori(posti, m.posti));
    }
    setScelta(nome);
  };

  const pieni = posti.filter((p) => p.persona_id).length;

  const assegna = (indice: number, persona: string | null) => {
    const giaInCampo = persona ? posti.some((p) => p.persona_id === persona) : false;
    if (libero && persona && !posti[indice].persona_id && !giaInCampo && pieni >= massimo) {
      setAvviso(`In campo ci sono già ${massimo} giocatori: togline uno prima di aggiungerne un altro.`);
      setScelto(null);
      return;
    }
    setAvviso(null);
    setPosti((attuali) =>
      attuali.map((p, i) => {
        if (i === indice) return { ...p, persona_id: persona };
        if (persona && p.persona_id === persona) return { ...p, persona_id: attuali[indice].persona_id };
        return p;
      }),
    );
    setScelto(null);
    // chi non ha ancora il numero di maglia: lo si scrive subito
    if (persona && perId.get(persona)?.numero === null) onNumero(persona);
  };

  const compila = () => {
    const usati = new Set(posti.map((p) => p.persona_id).filter(Boolean) as string[]);
    const nuovi = posti.map((p) => ({ ...p }));
    let inCampoOra = usati.size;
    for (const p of nuovi) {
      if (p.persona_id || inCampoOra >= massimo) continue;
      // nel modulo libero si riempiono solo i posti adatti a qualcuno
      const adatto =
        convocati.find((c) => !usati.has(c.id) && c.posizioni[0] === p.sigla) ??
        convocati.find((c) => !usati.has(c.id) && c.posizioni.includes(p.sigla)) ??
        (libero
          ? undefined
          : (convocati.find((c) => !usati.has(c.id) && c.ruolo === ruoloDaSigla(p.sigla)) ??
            convocati.find(
              (c) => !usati.has(c.id) && (p.sigla === "POR" ? c.ruolo === "Portiere" : c.ruolo !== "Portiere"),
            )));
      if (adatto) {
        p.persona_id = adatto.id;
        usati.add(adatto.id);
        inCampoOra += 1;
      }
    }
    setPosti(nuovi);
  };

  const postoScelto = scelto !== null ? posti[scelto] : null;
  const inCampoOra = new Set(posti.map((p) => p.persona_id).filter(Boolean) as string[]);
  const suggeriti = postoScelto
    ? [...convocati].sort((a, b) => punteggio(b, postoScelto.sigla) - punteggio(a, postoScelto.sigla))
    : [];
  const prefScelto = scelta.startsWith("pref:") ? preferiti.find((p) => `pref:${p.id}` === scelta) : undefined;
  const sigleInCampo = posti.filter((p) => p.persona_id).map((p) => p.sigla);
  const nomeModulo = libero
    ? `${LIBERO} ${nomeModuloLibero(sigleInCampo)}`
    : (prefScelto?.nome ?? scelta);
  const attivo = (nome: string) =>
    nome === scelta || (prefScelto && !prefScelto.posti && prefScelto.nome === nome) || false;

  const aggiungiPreferito = async (nome: string, postiPref: Posto[] | null) => {
    const { data, error } = await clientBrowser()
      .from("modulo_preferito")
      .insert({
        societa_id: societaId,
        squadra_id: squadraId,
        giocatori_per_parte: massimo,
        nome,
        posti: postiPref,
        ordine: preferiti.length,
      })
      .select("id, nome, posti")
      .single();
    if (error || !data) {
      setAvviso("Non sono riuscito a salvare il preferito. Riprova.");
      return null;
    }
    const nuovo = data as Preferito;
    setPreferiti((attuali) => [...attuali, nuovo]);
    return nuovo;
  };

  const rimuoviPreferito = async (id: string) => {
    const { error } = await clientBrowser()
      .from("modulo_preferito")
      .update({ archiviato_il: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      setAvviso("Non sono riuscito a togliere il preferito. Riprova.");
      return;
    }
    setPreferiti((attuali) => attuali.filter((p) => p.id !== id));
    if (scelta === `pref:${id}`) setScelta(LIBERO);
  };

  const salvaLiberoNeiPreferiti = async () => {
    const nome = nomeNuovo.trim() || nomeModuloLibero(sigleInCampo);
    const postiPref = posti.filter((p) => p.persona_id).map(({ sigla, x, y }) => ({ sigla, x, y }));
    const nuovo = await aggiungiPreferito(nome, postiPref);
    if (nuovo) {
      setNomeNuovo("");
      setPosti(ricollocaGiocatori(posti, postiPref));
      setScelta(`pref:${nuovo.id}`);
    }
  };
  // nel modulo libero, a squadra completa, i posti vuoti spariscono per pulizia
  const postiVisibili = libero && pieni >= massimo ? posti.map((p) => (p.persona_id ? p : null)) : posti;

  return (
    <div>
      <div className="mb-3 rounded-2xl bg-slate-900 p-3 text-center text-white">
        <p className="text-[11px] uppercase tracking-wide text-slate-400">{contesto}</p>
        <p className="font-bold">{titolo.replace(/ \d+ – \d+ /, " – ")}</p>
        <p className="mt-0.5 text-xs text-slate-300">Formazione iniziale · {nomeModulo}</p>
      </div>

      {/* Scelta del modulo: preferiti in cima, poi i moduli per numero di difensori */}
      <div className="mb-3 space-y-1.5">
        <RigaModuli titolo="Preferiti">
          <button
            type="button"
            onClick={() => setPannelloPreferiti(true)}
            className="min-h-9 shrink-0 whitespace-nowrap rounded-full border border-dashed border-emerald-700 bg-emerald-50 px-3 text-sm font-bold text-emerald-800"
          >
            + Nuovo
          </button>
          {libero ? <TastoModulo nome="Libero" attivo onClick={() => undefined} /> : null}
          {preferiti.map((p) => (
            <TastoModulo
              key={p.id}
              nome={p.nome}
              stella
              attivo={scelta === `pref:${p.id}`}
              onClick={() => cambiaModulo(`pref:${p.id}`)}
            />
          ))}
        </RigaModuli>
        {gruppiModuli(moduli.map((m) => m.nome)).map((g) => (
          <RigaModuli key={g.titolo} titolo={g.titolo}>
            {g.nomi.map((nome) => (
              <TastoModulo key={nome} nome={nome} attivo={attivo(nome)} onClick={() => cambiaModulo(nome)} />
            ))}
          </RigaModuli>
        ))}
      </div>

      <SceltaVista vista={vista} onVista={setVista} maglie={maglie} />
      <CampoPartita
        misure={misure}
        sfalsa={vista === "entrambe"}
        className="mx-auto max-h-[calc(100svh-10rem)] w-full rounded-xl"
        pedine={[
          // l'avversario, col modulo scelto
          ...(vista === "noi"
            ? []
            : postiAvversario(massimo, modAvv).posti.map(
                (p, i) =>
                  ({
                    chiave: `a${i}`,
                    squadra: "loro",
                    portiere: p.sigla === "POR",
                    x: 100 - p.x,
                    y: 100 - p.y,
                    colore: maglie.loro,
                    testoColore: testoSu(maglie.loro),
                    testo: "",
                  }) satisfies Pedina,
              )),
          ...(vista === "loro" ? [] : postiVisibili).flatMap((p, i) => {
          if (!p) return [];
          const c = p.persona_id ? perId.get(p.persona_id) : undefined;
          return [
            {
              chiave: `p${i}`,
              squadra: c ? ("noi" as const) : undefined,
              portiere: p.sigla === "POR",
              x: p.x,
              y: p.y,
              colore: maglie.noi,
              testoColore: testoSu(maglie.noi),
              testo: c ? (c.numero !== null ? String(c.numero) : "?") : "+",
              etichetta: c && vista === "noi" ? (c.cognome.length > 10 ? `${c.cognome.slice(0, 9)}.` : c.cognome) : undefined,
              vuota: !c,
              selezionata: scelto === i,
              onTocca: () => setScelto(i),
            } satisfies Pedina,
          ];
        }),
        ]}
      />
      <p className="mt-2 text-center text-xs text-slate-500">
        {libero
          ? `Modulo libero: tocca qualsiasi posizione per metterci un giocatore (${pieni}/${massimo}).`
          : "Tocca un posto per scegliere il giocatore. Con \"+ Nuovo\" crei un modulo tuo."}
      </p>
      {libero && pieni > 0 ? (
        <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
          <p className="mb-2 text-sm font-semibold text-emerald-900">Salva questo modulo nei preferiti</p>
          <div className="flex gap-2">
            <input
              value={nomeNuovo}
              onChange={(e) => setNomeNuovo(e.target.value)}
              placeholder={nomeModuloLibero(sigleInCampo)}
              aria-label="Nome del modulo"
              className="min-w-0 flex-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-base"
            />
            <button
              type="button"
              onClick={() => void salvaLiberoNeiPreferiti()}
              className="shrink-0 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white"
            >
              Salva
            </button>
          </div>
          <p className="mt-1.5 text-xs text-emerald-900/80">Si salvano le posizioni, non i giocatori.</p>
        </div>
      ) : null}
      {avviso ? <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-center text-xs text-amber-900">{avviso}</p> : null}

      {/* Avversario e maglie */}
      <div className="mt-3 space-y-1.5 rounded-2xl border border-slate-200 bg-white p-2.5">
        {!avversarioDefinito ? (
          <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-xs font-semibold text-amber-900">
            Modulo dell&apos;avversario da definire: sceglilo qui sotto (o scrivilo nel piano gara).
          </p>
        ) : daPianoGara ? (
          <p className="px-1 text-xs text-slate-500">Modulo avversario preso dal piano gara: cambialo se in campo è diverso.</p>
        ) : null}
        <RigaModuli titolo="Avversario">
          {moduliPer(massimo).map((m) => (
            <TastoModulo key={m.nome} nome={m.nome} attivo={avversarioDefinito && modAvv === m.nome} onClick={() => onModuloAvversario(m.nome)} />
          ))}
        </RigaModuli>
        <button type="button" onClick={onDistinta} className="flex w-full items-center gap-2 rounded-xl px-1 py-1 text-sm font-semibold text-slate-700">
          <Camera className="h-6 w-6 text-slate-500" />
          Formazione avversaria
          <span className="text-xs font-normal text-slate-500">{distintaLetta ? `· ${distintaLetta} in distinta` : "· numeri e posizioni"}</span>
          <span className="ml-auto text-emerald-700">{distintaLetta ? "Apri" : "Foto"}</span>
        </button>
        <button type="button" onClick={onMaglie} className="flex w-full items-center gap-2 rounded-xl px-1 py-1 text-sm font-semibold text-slate-700">
          <IconaMaglia colore={maglie.noi} className="h-6 w-6" />
          <IconaMaglia colore={maglie.loro} className="h-6 w-6" />
          Colore delle maglie
          <span className="ml-auto text-emerald-700">Cambia</span>
        </button>
        <button type="button" onClick={onNumeri} className="flex w-full items-center gap-2 rounded-xl px-1 py-1 text-sm font-semibold text-slate-700">
          <Shirt className="h-6 w-6 text-slate-500" />
          Numeri di maglia
          {convocati.some((c) => c.numero === null) ? (
            <span className="text-xs font-normal text-amber-700">· {convocati.filter((c) => c.numero === null).length} senza numero</span>
          ) : null}
          <span className="ml-auto text-emerald-700">Scrivi</span>
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <BottoneGrande onClick={compila}>Compila da sola</BottoneGrande>
        <BottoneGrande onClick={() => setPosti((attuali) => attuali.map((p) => ({ ...p, persona_id: null })))}>
          Svuota
        </BottoneGrande>
      </div>
      <div className="mt-2">
        <BottoneGrande
          tono="verde"
          disabled={pieni === 0}
          onClick={() => {
            const mancano = massimo - pieni;
            if (mancano > 0 && !confirm(`Mancano ${mancano} giocatori in campo. Iniziare comunque?`)) return;
            // nel modulo libero si salvano solo le posizioni occupate
            onInizia(nomeModulo, libero ? posti.filter((p) => p.persona_id) : posti);
          }}
        >
          Inizia 1° tempo ({pieni}/{massimo})
        </BottoneGrande>
      </div>

      {pannelloPreferiti ? (
        <Foglio titolo="Nuovo preferito" onChiudi={() => setPannelloPreferiti(false)}>
          <p className="mb-2 text-sm font-semibold text-slate-700">Crea un modulo da zero</p>
          <BottoneGrande
            tono="verde"
            onClick={() => {
              cambiaModulo(LIBERO);
              setPannelloPreferiti(false);
            }}
          >
            Costruisci sul campo
          </BottoneGrande>
          <p className="mt-1.5 text-xs text-slate-500">
            Metti i giocatori in qualsiasi posizione, poi salva il modulo con un nome.
          </p>

          <p className="mb-2 mt-5 text-sm font-semibold text-slate-700">Aggiungi un modulo esistente</p>
          <div className="flex flex-wrap gap-1.5">
            {moduli
              .filter((m) => !preferiti.some((p) => !p.posti && p.nome === m.nome))
              .map((m) => (
                <TastoModulo
                  key={m.nome}
                  nome={`+ ${m.nome}`}
                  attivo={false}
                  onClick={() => void aggiungiPreferito(m.nome, null)}
                />
              ))}
          </div>

          {preferiti.length > 0 ? (
            <>
              <p className="mb-1 mt-5 text-sm font-semibold text-slate-700">I preferiti della squadra</p>
              <ul className="divide-y divide-slate-100">
                {preferiti.map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-2 text-sm">
                    <span className="font-semibold">
                      ★ {p.nome}
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        {p.posti ? "costruito da zero" : "modulo standard"}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void rimuoviPreferito(p.id)}
                      className="text-xs font-semibold text-red-700"
                    >
                      Togli
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Foglio>
      ) : null}

      {postoScelto && scelto !== null ? (
        <Foglio titolo={`Posizione ${postoScelto.sigla || scelto + 1}: chi gioca?`} onChiudi={() => setScelto(null)}>
          <div className="grid grid-cols-2 gap-2">
            {suggeriti.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => assegna(scelto, c.id)}
                className={`min-h-12 rounded-xl border px-3 text-left text-sm font-semibold ${
                  postoScelto.persona_id === c.id
                    ? "border-emerald-700 bg-emerald-50"
                    : inCampoOra.has(c.id)
                      ? "border-slate-200 bg-slate-50 text-slate-400"
                      : "border-slate-300 bg-white"
                }`}
              >
                {c.numero !== null ? `${c.numero} ` : ""}
                {c.cognome}
                <span className="block text-[11px] font-normal text-slate-500">
                  {c.posizioni.join(" · ") || c.ruolo || ""}
                  {inCampoOra.has(c.id) && postoScelto.persona_id !== c.id ? " · già in campo (si scambiano)" : ""}
                </span>
              </button>
            ))}
          </div>
          {postoScelto.persona_id ? (
            <button
              type="button"
              onClick={() => assegna(scelto, null)}
              className="mt-3 w-full rounded-xl border border-slate-300 py-3 text-sm font-semibold"
            >
              Libera la posizione
            </button>
          ) : null}
        </Foglio>
      ) : null}
    </div>
  );
}

export type Preferito = { id: string; nome: string; posti: Posto[] | null };

// Cambio modulo a partita in corso: i giocatori vanno nelle nuove posizioni
// più vicine al loro ruolo; toccandone due si scambiano prima di confermare.
function FoglioCambioModulo({
  formato,
  preferiti,
  modulo,
  posti,
  misure,
  maglie,
  numero,
  cognome,
  espulso,
  onChiudi,
  onConferma,
}: {
  formato: number;
  preferiti: Preferito[];
  modulo: string;
  posti: PostoInCampo[];
  misure: Misure;
  maglie: { noi: string; loro: string };
  numero: (id: string) => string;
  cognome: (id: string) => string;
  espulso: (id: string) => boolean;
  onChiudi: () => void;
  onConferma: (modulo: string, posti: PostoInCampo[]) => void;
}) {
  const standard = moduliPer(formato);
  const scelte = [
    ...preferiti.filter((p) => p.posti && p.posti.length === formato).map((p) => ({ nome: p.nome, posti: p.posti as Posto[], stella: true })),
    ...standard.map((m) => ({ nome: m.nome, posti: m.posti, stella: false })),
  ];
  const [scelta, setScelta] = useState<string | null>(null);
  const [nuovi, setNuovi] = useState<PostoInCampo[]>(posti);
  const [toccato, setToccato] = useState<number | null>(null);

  const scegli = (nome: string, schema: Posto[]) => {
    setScelta(nome);
    setToccato(null);
    setNuovi(ricollocaGiocatori(posti, schema));
  };
  const tocca = (i: number) => {
    if (toccato === null) return setToccato(i);
    if (toccato !== i)
      setNuovi((attuali) => {
        const n = [...attuali];
        const a = n[toccato].persona_id;
        n[toccato] = { ...n[toccato], persona_id: n[i].persona_id };
        n[i] = { ...n[i], persona_id: a };
        return n;
      });
    setToccato(null);
  };

  return (
    <Foglio titolo={`Cambia modulo · ora ${modulo || "—"}`} onChiudi={onChiudi}>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-2">
        {scelte.map((m) => (
          <TastoModulo key={(m.stella ? "★" : "") + m.nome} nome={m.nome} stella={m.stella} attivo={scelta === m.nome} onClick={() => scegli(m.nome, m.posti)} />
        ))}
      </div>
      {scelta ? (
        <>
          <CampoPartita
            misure={misure}
            className="mx-auto max-h-[48svh] w-full rounded-xl"
            pedine={nuovi.map((p, i) => ({
              chiave: `m${i}`,
              x: p.x,
              y: p.y,
              colore: maglie.noi,
              testoColore: testoSu(maglie.noi),
              testo: p.persona_id ? numero(p.persona_id) : "",
              vuota: !p.persona_id,
              etichetta: p.persona_id ? cognome(p.persona_id).slice(0, 11) : undefined,
              sbiadita: p.persona_id ? espulso(p.persona_id) : false,
              selezionata: toccato === i,
              onTocca: () => tocca(i),
            }))}
          />
          <p className="mt-1.5 text-center text-xs text-slate-500">
            {toccato === null ? "Per spostare qualcuno tocca due giocatori: si scambiano di posto." : "Ora tocca il giocatore con cui scambiarlo."}
          </p>
          <div className="mt-3">
            <BottoneGrande tono="verde" onClick={() => onConferma(scelta, nuovi)}>
              Passa al {scelta}
            </BottoneGrande>
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm text-slate-500">Scegli il nuovo modulo: i giocatori si sistemano da soli, poi puoi spostarli.</p>
      )}
    </Foglio>
  );
}

function RigaModuli({ titolo, children }: { titolo: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-[4.75rem] shrink-0 whitespace-nowrap text-[10px] font-bold uppercase tracking-tight text-slate-500">
        {titolo}
      </span>
      <div className="flex min-w-0 gap-1.5 overflow-x-auto py-0.5">{children}</div>
    </div>
  );
}

function TastoModulo({
  nome,
  attivo,
  stella,
  onClick,
}: {
  nome: string;
  attivo: boolean;
  stella?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={attivo}
      className={`min-h-9 shrink-0 whitespace-nowrap rounded-full border px-2.5 text-sm font-semibold ${
        attivo ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700"
      }`}
    >
      {stella ? <span className={attivo ? "text-amber-300" : "text-amber-500"}>★ </span> : null}
      {nome}
    </button>
  );
}

// Raggruppa i moduli per numero di difensori (la prima cifra del nome).
function gruppiModuli(nomi: string[]): { titolo: string; nomi: string[] }[] {
  const gruppi = new Map<string, string[]>();
  for (const nome of nomi) {
    const difensori = /^\d+-/.test(nome) ? nome.split("-")[0] : null;
    const titolo = difensori ? `Difesa a ${difensori}` : "Moduli";
    gruppi.set(titolo, [...(gruppi.get(titolo) ?? []), nome]);
  }
  return [...gruppi.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([titolo, elenco]) => ({ titolo, nomi: elenco }));
}

function ruoloDaSigla(sigla: string): string | null {
  if (sigla === "POR") return "Portiere";
  if (["TD", "TDA", "DC", "TS", "TSA"].includes(sigla)) return "Difensore";
  if (["CDC", "CC", "COC", "ED", "ES"].includes(sigla)) return "Centrocampista";
  if (["AD", "AS", "SP", "AT"].includes(sigla)) return "Attaccante";
  return null;
}

function punteggio(c: Convocato, sigla: string): number {
  if (c.posizioni.includes(sigla)) return 3;
  if (c.ruolo && c.ruolo === ruoloDaSigla(sigla)) return 2;
  if (sigla !== "POR" && c.ruolo !== "Portiere") return 1;
  return 0;
}
