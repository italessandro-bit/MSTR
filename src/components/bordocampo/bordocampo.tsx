"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Campo, type InfoGiocatore } from "./campo";
import { BottoneGrande, Foglio } from "./foglio";
import { useEventi } from "./usa-eventi";
import { GRIGLIA_LIBERA, moduliPer, nomeModuloLibero, ricollocaGiocatori, type Posto } from "@/lib/bordocampo/moduli";
import {
  calcolaStato,
  disponibiliPerEntrare,
  formattaCronometro,
  inCampo,
  minutoCorrente,
  type Evento,
  type PostoInCampo,
  type TipoEvento,
} from "@/lib/bordocampo/stato";
import { clientBrowser } from "@/lib/supabase/browser";

export type Convocato = {
  id: string;
  nome: string;
  cognome: string;
  numero: number | null;
  ruolo: string | null;
  posizioni: string[];
};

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
  | { tipo: "scegli_posto"; indice: number }
  | { tipo: "assist"; evento: string; marcatore: string }
  | { tipo: "dettagli_gol"; evento: string; nostro: boolean }
  | { tipo: "gol_nostro" }
  | { tipo: "cambio"; esce: string }
  | { tipo: "entra"; entra: string }
  | { tipo: "scambio"; persona: string }
  | { tipo: "nota"; persona: string | null }
  | { tipo: "cronaca" }
  | { tipo: "minuti" }
  | null;

const AZIONI_GOL = ["Azione manovrata", "Contropiede", "Palla inattiva", "Rigore", "Errore avversario"];
const MODALITA_GOL = ["Destro", "Sinistro", "Testa", "Altro"];

export function Bordocampo({
  attivitaId,
  societaId,
  societa,
  contesto,
  squadraId,
  preferiti,
  partita,
  convocati,
  eventiIniziali,
  puoModificare,
}: {
  attivitaId: string;
  societaId: string;
  societa: string;
  contesto: string; // categoria e tipo di partita, es. "Allievi · Campionato"
  squadraId: string;
  preferiti: Preferito[];
  partita: Partita;
  convocati: Convocato[];
  eventiIniziali: Evento[];
  puoModificare: boolean;
}) {
  const { eventi, registra, modifica, inAttesa, errore } = useEventi(attivitaId, societaId, eventiIniziali);
  const [adesso, setAdesso] = useState(() => Date.now());
  const [pannello, setPannello] = useState<Pannello>(null);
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
  const nome = (id: string | null | undefined) => {
    const c = id ? perId.get(id) : undefined;
    return c ? `${c.numero !== null ? `${c.numero} ` : ""}${c.cognome}` : "—";
  };
  const info = (id: string): InfoGiocatore | undefined => {
    const c = perId.get(id);
    return c ? { numero: c.numero, cognome: c.cognome, gialli: stato.ammoniti.get(id) ?? 0 } : undefined;
  };

  const base = () => ({
    tempo: stato.tempoCorrente || 1,
    minuto: stato.fase === "in_corso" ? minutoCorrente(stato) : null,
    persona_id: null,
    persona2_id: null,
  });

  const evento = (tipo: TipoEvento, campi: Partial<Evento> = {}) =>
    registra({ ...base(), tipo, ...campi });

  const aggiornaStatoAttivita = (valore: "in_corso" | "conclusa" | "programmata") => {
    void clientBrowser().from("attivita").update({ stato: valore }).eq("id", attivitaId);
  };

  const ospiti = !partita.in_casa;
  const nomeNoi = societa;
  const titoloPunteggio = ospiti
    ? `${partita.avversario} ${stato.loro} – ${stato.noi} ${nomeNoi}`
    : `${nomeNoi} ${stato.noi} – ${stato.loro} ${partita.avversario}`;

  if (!puoModificare) {
    return (
      <Guscio attivitaId={attivitaId} inAttesa={0} errore={null}>
        <p className="mt-6 text-center text-sm text-slate-600">
          Non hai i permessi per usare il Bordocampo di questa partita.
        </p>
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
          onInizia={(modulo, posti) => {
            evento("formazione", { dettagli: { modulo, posti }, minuto: null });
            // un istante dopo la formazione, così l'ordine è sicuro
            setTimeout(() => {
              registra({ tempo: 1, minuto: 0, persona_id: null, persona2_id: null, tipo: "inizio_tempo" });
              aggiornaStatoAttivita("in_corso");
            }, 20);
          }}
          titolo={titoloPunteggio}
          contesto={contesto}
          preferitiIniziali={preferiti}
          societaId={societaId}
          squadraId={squadraId}
        />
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

  const ultimoAnnullabile = [...stato.validi].reverse().find((e) => e.tipo !== "formazione");

  return (
    <Guscio attivitaId={attivitaId} inAttesa={inAttesa} errore={errore}>
      {/* Punteggio e cronometro */}
      <div className="sticky top-0 z-20 -mx-3 mb-3 bg-slate-900 px-3 py-3 text-white">
        <p className="truncate text-center text-[11px] uppercase tracking-wide text-slate-400">{contesto}</p>
        <p className="truncate text-center text-sm text-slate-200">{titoloPunteggio.replace(/ \d+ – \d+ /, " – ")}</p>
        <div className="flex items-center justify-between gap-3">
          <p className="text-4xl font-black tabular-nums">
            {ospiti ? stato.loro : stato.noi}
            <span className="mx-2 text-slate-500">–</span>
            {ospiti ? stato.noi : stato.loro}
          </p>
          <div className="text-right">
            {stato.fase === "in_corso" ? (
              <>
                <p className="text-xs uppercase tracking-wide text-slate-400">{stato.tempoCorrente}° tempo</p>
                <p className={`text-3xl font-black tabular-nums ${recupero ? "text-amber-300" : ""}`}>
                  {formattaCronometro(stato.secondiTempo)}
                </p>
                {recupero ? (
                  <p className="text-xs font-semibold text-amber-300">
                    +{Math.floor((stato.secondiTempo - durata) / 60) + 1}&apos; di recupero
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-xl font-bold text-amber-300">
                {ultimoTempo ? "Tempi terminati" : `Fine ${stato.tempiGiocati}° tempo`}
              </p>
            )}
          </div>
        </div>
        <div className="mt-2">
          {stato.fase === "in_corso" ? (
            <button
              type="button"
              onClick={() => {
                if (confirm(`Terminare il ${stato.tempoCorrente}° tempo?`)) evento("fine_tempo");
              }}
              className="w-full rounded-xl bg-white/10 py-2.5 text-sm font-bold"
            >
              Fine {stato.tempoCorrente}° tempo
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {!ultimoTempo ? (
                <button
                  type="button"
                  onClick={() =>
                    registra({ tempo: stato.tempiGiocati + 1, minuto: 0, persona_id: null, persona2_id: null, tipo: "inizio_tempo" })
                  }
                  className="rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-900"
                >
                  Inizia {stato.tempiGiocati + 1}° tempo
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
                className={`rounded-xl py-2.5 text-sm font-bold ${ultimoTempo ? "col-span-2 bg-emerald-500 text-slate-900" : "bg-white/10"}`}
              >
                Fine partita
              </button>
            </div>
          )}
        </div>
      </div>

      <Campo posti={stato.posti} info={info} onTocca={(i) => {
        const id = stato.posti[i]?.persona_id;
        if (id) setPannello({ tipo: "giocatore", persona: id });
      }} />

      {/* Panchina */}
      <div className="mt-3">
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          Panchina · cambi {stato.sostituzioni}
          {partita.max_sostituzioni !== null ? `/${partita.max_sostituzioni}` : ""}
        </p>
        {disponibili.length === 0 ? (
          <p className="text-sm text-slate-500">Nessun giocatore disponibile.</p>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {disponibili.map((id) => (
              <button
                key={id}
                type="button"
                disabled={limiteCambi}
                onClick={() => setPannello({ tipo: "entra", entra: id })}
                className="flex shrink-0 items-center gap-2 rounded-full border border-slate-300 bg-white py-1.5 pl-1.5 pr-3 text-sm font-semibold disabled:opacity-40"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-white">
                  {perId.get(id)?.numero ?? "–"}
                </span>
                {perId.get(id)?.cognome}
              </button>
            ))}
          </div>
        )}
        {limiteCambi ? (
          <p className="mt-1 text-xs font-semibold text-amber-700">Limite di sostituzioni raggiunto.</p>
        ) : null}
      </div>

      {/* Azioni principali */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <BottoneGrande tono="verde" onClick={() => setPannello({ tipo: "gol_nostro" })}>
          Gol nostro
        </BottoneGrande>
        <BottoneGrande
          tono="rosso"
          onClick={() => {
            const e = evento("gol_subito");
            setPannello({ tipo: "dettagli_gol", evento: e.id, nostro: false });
          }}
        >
          Gol subito
        </BottoneGrande>
        <BottoneGrande onClick={() => setPannello({ tipo: "cronaca" })}>Cronaca</BottoneGrande>
        <BottoneGrande onClick={() => setPannello({ tipo: "minuti" })}>Minuti</BottoneGrande>
        <BottoneGrande onClick={() => setPannello({ tipo: "nota", persona: null })}>Nota di squadra</BottoneGrande>
        <BottoneGrande
          disabled={!ultimoAnnullabile}
          onClick={() => {
            if (ultimoAnnullabile && confirm(`Annullare: ${descrivi(ultimoAnnullabile, nome)}?`))
              modifica(ultimoAnnullabile.id, { annullato: true });
          }}
        >
          Annulla ultimo
        </BottoneGrande>
      </div>

      {/* Pannelli */}
      {pannello?.tipo === "giocatore" ? (
        <Foglio titolo={nome(pannello.persona)} onChiudi={() => setPannello(null)}>
          <div className="grid grid-cols-2 gap-2">
            <BottoneGrande
              tono="verde"
              onClick={() => {
                const e = evento("gol", { persona_id: pannello.persona });
                setPannello({ tipo: "assist", evento: e.id, marcatore: pannello.persona });
              }}
            >
              Gol
            </BottoneGrande>
            <BottoneGrande
              tono="blu"
              disabled={limiteCambi || disponibili.length === 0}
              onClick={() => setPannello({ tipo: "cambio", esce: pannello.persona })}
            >
              Cambio
            </BottoneGrande>
            <BottoneGrande
              tono="giallo"
              onClick={() => {
                evento("cartellino_giallo", { persona_id: pannello.persona });
                setPannello(null);
              }}
            >
              Ammonizione
            </BottoneGrande>
            <BottoneGrande
              tono="rosso"
              onClick={() => {
                if (confirm(`Espulsione di ${nome(pannello.persona)}?`)) {
                  evento("cartellino_rosso", { persona_id: pannello.persona });
                  setPannello(null);
                }
              }}
            >
              Espulsione
            </BottoneGrande>
            <BottoneGrande onClick={() => setPannello({ tipo: "scambio", persona: pannello.persona })}>
              Scambia posizione
            </BottoneGrande>
            <BottoneGrande
              onClick={() => {
                evento("infortunio", { persona_id: pannello.persona });
                setPannello(null);
              }}
            >
              Infortunio
            </BottoneGrande>
            <div className="col-span-2">
              <BottoneGrande onClick={() => setPannello({ tipo: "nota", persona: pannello.persona })}>
                Nota sul giocatore
              </BottoneGrande>
            </div>
          </div>
        </Foglio>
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
              setPannello({ tipo: "dettagli_gol", evento: e.id, nostro: true });
            }}
            className="mt-3 w-full rounded-xl border border-slate-300 py-3 text-sm font-semibold"
          >
            Autogol dell&apos;avversario
          </button>
        </Foglio>
      ) : null}

      {pannello?.tipo === "assist" ? (
        <Foglio titolo="Gol registrato · assist?" onChiudi={() => setPannello(null)}>
          <ElencoScelta
            voci={campo.filter((id) => id !== pannello.marcatore).map((id) => ({ id, testo: nome(id) }))}
            onScegli={(id) => {
              modifica(pannello.evento, { persona2_id: id });
              setPannello({ tipo: "dettagli_gol", evento: pannello.evento, nostro: true });
            }}
          />
          <button
            type="button"
            onClick={() => setPannello({ tipo: "dettagli_gol", evento: pannello.evento, nostro: true })}
            className="mt-3 w-full rounded-xl border border-slate-300 py-3 text-sm font-semibold"
          >
            Nessun assist
          </button>
        </Foglio>
      ) : null}

      {pannello?.tipo === "dettagli_gol" ? (
        <DettagliGol
          nostro={pannello.nostro}
          onChiudi={() => setPannello(null)}
          onSalva={(dettagli) => {
            const e = eventi.find((x) => x.id === pannello.evento);
            if (e) modifica(e.id, { dettagli: { ...e.dettagli, ...dettagli } });
            setPannello(null);
          }}
        />
      ) : null}

      {pannello?.tipo === "cambio" ? (
        <Foglio titolo={`Esce ${nome(pannello.esce)} · chi entra?`} onChiudi={() => setPannello(null)}>
          <ElencoScelta
            voci={disponibili.map((id) => ({ id, testo: nome(id) }))}
            onScegli={(id) => {
              evento("sostituzione", { persona_id: pannello.esce, persona2_id: id });
              setPannello(null);
            }}
          />
        </Foglio>
      ) : null}

      {pannello?.tipo === "entra" ? (
        <Foglio titolo={`Entra ${nome(pannello.entra)} · chi esce?`} onChiudi={() => setPannello(null)}>
          <ElencoScelta
            voci={campo.map((id) => ({ id, testo: nome(id) }))}
            onScegli={(id) => {
              evento("sostituzione", { persona_id: id, persona2_id: pannello.entra });
              setPannello(null);
            }}
          />
        </Foglio>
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
          titolo={pannello.persona ? `Nota su ${nome(pannello.persona)}` : "Nota di squadra"}
          onChiudi={() => setPannello(null)}
          onSalva={(testo) => {
            evento("nota", { persona_id: pannello.persona, dettagli: { testo } });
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
    </Guscio>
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

function ElencoScelta({ voci, onScegli }: { voci: { id: string; testo: string }[]; onScegli: (id: string) => void }) {
  if (voci.length === 0) return <p className="text-sm text-slate-500">Nessun giocatore disponibile.</p>;
  return (
    <div className="grid grid-cols-2 gap-2">
      {voci.map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => onScegli(v.id)}
          className="min-h-12 rounded-xl border border-slate-300 bg-white px-3 text-left text-sm font-semibold active:bg-slate-100"
        >
          {v.testo}
        </button>
      ))}
    </div>
  );
}

function DettagliGol({
  nostro,
  onChiudi,
  onSalva,
}: {
  nostro: boolean;
  onChiudi: () => void;
  onSalva: (d: Record<string, unknown>) => void;
}) {
  const [azione, setAzione] = useState<string | null>(null);
  const [modalita, setModalita] = useState<string | null>(null);
  return (
    <Foglio titolo={nostro ? "Com'è nato il gol? (facoltativo)" : "Gol subito · com'è nato? (facoltativo)"} onChiudi={onChiudi}>
      <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Azione</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {AZIONI_GOL.map((a) => (
          <Chip key={a} attivo={azione === a} onClick={() => setAzione(azione === a ? null : a)}>
            {a}
          </Chip>
        ))}
      </div>
      <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Realizzazione</p>
      <div className="mb-5 flex flex-wrap gap-2">
        {MODALITA_GOL.map((m) => (
          <Chip key={m} attivo={modalita === m} onClick={() => setModalita(modalita === m ? null : m)}>
            {m}
          </Chip>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <BottoneGrande onClick={onChiudi}>Salta</BottoneGrande>
        <BottoneGrande tono="verde" onClick={() => onSalva({ azione, modalita })}>
          Salva
        </BottoneGrande>
      </div>
    </Foglio>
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
  const d = e.dettagli as Record<string, string | boolean | null | undefined>;
  const come = [d.azione, d.modalita].filter((v) => typeof v === "string" && v).join(", ");
  const extra = come ? ` (${come})` : "";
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
      return `Gol subito${extra}`;
    case "cartellino_giallo":
      return `Ammonizione a ${nome(e.persona_id)}`;
    case "cartellino_rosso":
      return `Espulsione di ${nome(e.persona_id)}`;
    case "sostituzione":
      return `Esce ${nome(e.persona_id)}, entra ${nome(e.persona2_id)}`;
    case "scambio":
      return `Scambio di posizione: ${nome(e.persona_id)} e ${nome(e.persona2_id)}`;
    case "infortunio":
      return `Infortunio di ${nome(e.persona_id)}`;
    case "nota":
      return `Nota${e.persona_id ? ` su ${nome(e.persona_id)}` : ""}: ${d.testo ?? ""}`;
    case "formazione":
      return `Formazione (${d.modulo ?? ""})`;
  }
}

function Cronaca({
  eventi,
  nome,
  onAnnulla,
}: {
  eventi: Evento[];
  nome: (id: string | null) => string;
  onAnnulla?: (e: Evento) => void;
}) {
  const visibili = eventi.filter((e) => e.tipo !== "formazione").reverse();
  if (visibili.length === 0) return <p className="text-sm text-slate-500">Nessun evento.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {visibili.map((e) => (
        <li key={e.id} className="flex items-start gap-3 py-2.5">
          <span className="w-12 shrink-0 text-sm font-bold tabular-nums text-slate-500">
            {e.minuto !== null ? `${e.minuto}'` : ""}
            <span className="block text-[10px] font-normal">{e.tempo}°T</span>
          </span>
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

  const info = (id: string) => {
    const c = perId.get(id);
    return c ? { numero: c.numero, cognome: c.cognome, gialli: 0 } : undefined;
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

      <Campo
        posti={postiVisibili}
        info={info}
        selezionato={scelto}
        compatto={libero}
        onTocca={(i) => setScelto(i)}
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
