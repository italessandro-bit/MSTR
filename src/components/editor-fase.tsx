"use client";

import { useState } from "react";
import { SpazioFase } from "@/components/campo-metri";
import { Contatore, EditorLavoro, Smistamento, classiInput, dividi, type Ragazzo, type ZonaAltrui } from "@/components/editor-lavoro";
import { COLORI_PARTI } from "@/lib/configurazioni";
import type { Catalogo } from "@/lib/categorie-lavoro";
import {
  MAX_ESERCIZI,
  ORGANIZZAZIONE_ATTUALE,
  areaEsercizio,
  esercizioVuoto,
  misuraTesto,
  riassuntoEsercizio,
  testoMister,
  type Esercizio,
  type Misure,
  type Rettangolo,
} from "@/lib/seduta";
import { salvaInLibreria } from "@/app/(app)/azioni";
import { adattaDaLibreria, type VoceLibreria } from "@/lib/libreria";

export type { Ragazzo };

const coloreDi = (i: number) => COLORI_PARTI[i % COLORI_PARTI.length];

// Una fase della seduta è un blocco di tempo. Dentro: N esercizi in
// contemporanea (spazi e mister diversi); ognuno con le sue stazioni,
// squadre e jolly. Viaggia nel modulo come JSON in "esercizi".
export function EditorFase({
  eserciziIniziali,
  misure,
  porzione,
  ragazzi,
  occupate = [],
  staff = [],
  libreria = [],
  durata,
  societaId,
  catalogo,
}: {
  eserciziIniziali: Esercizio[];
  misure: Misure;
  porzione: Rettangolo | null;
  ragazzi: Ragazzo[]; // disponibili nel giorno dell'allenamento
  occupate?: ZonaAltrui[]; // zone occupate dai preparatori in questa fase
  staff?: string[]; // mister e collaboratori, per "chi segue"
  libreria?: VoceLibreria[];
  durata?: number;
  societaId: string;
  catalogo: Catalogo;
}) {
  const [esercizi, setEsercizi] = useState<Esercizio[]>(eserciziIniziali.length ? eserciziIniziali : [esercizioVuoto(misure, porzione)]);
  const [aperto, setAperto] = useState(eserciziIniziali.length > 1 ? -1 : 0);
  const [libreriaAperta, setLibreriaAperta] = useState<number | null>(null);
  const [cerca, setCerca] = useState("");
  const [esito, setEsito] = useState<Record<number, string>>({});

  const n = esercizi.length;
  const cambia = (i: number, e: Esercizio) => setEsercizi((l) => l.map((x, j) => (j === i ? e : x)));
  const ragazziDi = (e: Esercizio) => (n === 1 ? ragazzi : ragazzi.filter((r) => e.persone.includes(r.id)));
  const etichetta = (i: number) => (n > 1 ? `Esercizio ${i + 1}` : "Esercizio");

  function cambiaN(k: number) {
    k = Math.max(1, Math.min(MAX_ESERCIZI, k));
    if (k === n) return;
    if (k < n) {
      const tolto = esercizi[n - 1];
      const pieno = tolto.titolo || tolto.stazioni.some((s) => s.elementi.length || s.area);
      if (pieno && !confirm(`Togliere l'${etichetta(n - 1).toLowerCase()}${tolto.titolo ? ` (${tolto.titolo})` : ""}?`)) return;
      setEsercizi(esercizi.slice(0, k));
      if (aperto >= k) setAperto(-1);
    } else {
      setEsercizi([...esercizi, ...Array.from({ length: k - n }, () => esercizioVuoto(misure))]);
      setAperto(n);
    }
  }

  async function mettiInLibreria(i: number) {
    setEsito((x) => ({ ...x, [i]: "Salvataggio…" }));
    const r = await salvaInLibreria(esercizi[i]);
    if ("errore" in r) setEsito((x) => ({ ...x, [i]: r.errore }));
    else {
      cambia(i, { ...esercizi[i], libreria: r.id });
      setEsito((x) => ({ ...x, [i]: r.nuovo ? "Salvato nella libreria ✓" : "Aggiornato nella libreria ✓" }));
    }
  }

  const nomeTipologia = (e: Esercizio) => catalogo.tipologie.find((t) => t.id === e.tipologia)?.nome;
  const trovati = libreria.filter((x) => !cerca.trim() || x.titolo.toLowerCase().includes(cerca.trim().toLowerCase()));
  const conStazioni = esercizi.some((e) => e.stazioni.length > 1);

  return (
    <div className="space-y-4">
      <input type="hidden" name="organizzazione" value={JSON.stringify(ORGANIZZAZIONE_ATTUALE)} />
      <input type="hidden" name="esercizi" value={JSON.stringify(esercizi)} />

      {/* Quanti esercizi nello stesso tempo e chi va dove */}
      <fieldset className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3">
        <legend className="px-1 text-sm font-bold">Esercizi in contemporanea</legend>
        <div className="flex items-center gap-3">
          <Contatore valore={n} min={1} max={MAX_ESERCIZI} onChange={cambiaN} nome="Esercizi" />
          <p className="text-xs text-slate-600">
            {n === 1 ? "Un esercizio per tutto il gruppo, per tutto il tempo della fase" : `${n} esercizi nello stesso tempo, ognuno nel suo spazio e col suo mister`}
          </p>
        </div>
        {n > 1 ? (
          ragazzi.length ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-600">{ragazzi.length} ragazzi da dividere tra gli esercizi</p>
                <button
                  type="button"
                  onClick={() => {
                    const g = dividi(ragazzi, n);
                    setEsercizi((l) => l.map((e, i) => ({ ...e, persone: g[i], gruppi: [], stazioni: e.stazioni.map((s) => ({ ...s, composizione: [], jollyPersone: [] })) })));
                  }}
                  className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                >
                  {esercizi.some((e) => e.persone.length) ? "Rifai" : "Dividi"}
                </button>
              </div>
              {esercizi.some((e) => e.persone.length) ? (
                <Smistamento
                  ragazzi={ragazzi}
                  gruppi={esercizi.map((e, i) => ({ nome: e.titolo || etichetta(i), persone: e.persone }))}
                  colori={COLORI_PARTI}
                  onChange={(g) => setEsercizi((l) => l.map((e, i) => ({ ...e, persone: g[i].persone })))}
                />
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Nessun ragazzo disponibile da dividere.</p>
          )
        ) : null}
      </fieldset>

      {/* Lo spazio della fase: esercizi e stazioni sul campo */}
      {n > 1 || conStazioni ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <p className="mb-2 text-sm font-bold">Spazio della fase</p>
          <div className="flex gap-3">
            <SpazioFase misure={misure} esercizi={esercizi} porzione={porzione} evidenzia={aperto >= 0 ? aperto : undefined} className="w-28 shrink-0 rounded-xl" />
            <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
              {esercizi.map((e, i) => {
                const a = areaEsercizio(e);
                return (
                  <li key={i}>
                    <button type="button" onClick={() => setAperto(i)} className="flex w-full items-start gap-1.5 text-left">
                      <span className="mt-0.5 h-3 w-3 shrink-0 rounded-full" style={{ background: coloreDi(i) }} />
                      <span className="min-w-0">
                        <b className="block truncate">{e.titolo || etichetta(i)}</b>
                        <span className="block text-slate-500">
                          {riassuntoEsercizio(e)}
                          {a ? ` · ${misuraTesto(a)}` : " · spazio da definire"}
                        </span>
                        {e.mister.length ? <span className="block text-slate-600">👤 {testoMister(e)}</span> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}

      {/* Esercizi */}
      <div className="space-y-2">
        {esercizi.map((e, i) => (
          <div key={i} className="rounded-2xl border border-slate-200 bg-white" style={n > 1 ? { borderLeft: `5px solid ${coloreDi(i)}` } : undefined}>
            <button type="button" onClick={() => setAperto(aperto === i ? -1 : i)} className="flex w-full items-center gap-2 p-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wide text-slate-500">
                  {etichetta(i)}
                  {e.libreria ? " · dalla libreria" : ""}
                </span>
                <span className="block truncate font-bold">{e.titolo || "Senza titolo"}</span>
                <span className="block truncate text-xs text-slate-600">
                  {nomeTipologia(e) ? `${nomeTipologia(e)} · ` : ""}
                  {riassuntoEsercizio(e)}
                  {e.mister.length ? ` · 👤 ${testoMister(e)}` : ""}
                  {n > 1 ? ` · ${ragazziDi(e).length} ragazzi` : ""}
                </span>
              </span>
              <span className="text-slate-400">{aperto === i ? "▾" : "▸"}</span>
            </button>
            {aperto === i ? (
              <div className="border-t border-slate-100 p-3">
                <EditorLavoro
                  valore={e}
                  onChange={(x) => cambia(i, x)}
                  colore={coloreDi(i)}
                  numero={n > 1 ? i + 1 : undefined}
                  porzione={porzione}
                  ragazzi={ragazziDi(e)}
                  occupate={[
                    ...occupate,
                    ...esercizi.flatMap((x, j) => (j !== i ? x.stazioni.flatMap((s) => (s.area ? [{ area: s.area, colore: coloreDi(j), n: j + 1 }] : [])) : [])),
                  ]}
                  staff={staff}
                  durata={durata}
                  societaId={societaId}
                  cartella="sedute"
                  catalogo={catalogo}
                  testa={
                    <>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLibreriaAperta(libreriaAperta === i ? null : i)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700"
                        >
                          📚 Prendi dalla libreria
                        </button>
                        <button
                          type="button"
                          onClick={() => mettiInLibreria(i)}
                          disabled={!e.titolo.trim()}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-emerald-700 disabled:opacity-40"
                          title={e.titolo.trim() ? undefined : "Dai prima un titolo all'esercizio"}
                        >
                          {e.libreria ? "↻ Aggiorna nella libreria" : "＋ Salva nella libreria"}
                        </button>
                        {esito[i] ? <span className="self-center text-xs font-semibold text-slate-600">{esito[i]}</span> : null}
                      </div>
                      {libreriaAperta === i ? (
                        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                          <input value={cerca} onChange={(ev) => setCerca(ev.target.value)} placeholder="Cerca nella libreria" className={classiInput} />
                          {trovati.length === 0 ? (
                            <p className="text-xs text-slate-500">{libreria.length ? "Nessun esercizio trovato." : "La libreria è vuota: salva il primo esercizio."}</p>
                          ) : (
                            <ul className="max-h-72 space-y-1 overflow-y-auto">
                              {trovati.map((x) => (
                                <li key={x.id}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const pieno = e.titolo || e.stazioni.some((s) => s.elementi.length);
                                      if (pieno && !confirm(`Sostituire "${e.titolo || etichetta(i)}" con "${x.titolo}"?`)) return;
                                      cambia(i, adattaDaLibreria(x, misure, areaEsercizio(e) ?? (i === 0 ? porzione : null), e));
                                      setLibreriaAperta(null);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg bg-white p-1.5 text-left"
                                  >
                                    <SpazioFase misure={x.campo} esercizi={[x]} vista={areaEsercizio(x)} className="w-10 shrink-0 rounded" />
                                    <span className="min-w-0">
                                      <b className="block truncate text-sm">{x.titolo}</b>
                                      <span className="block truncate text-xs text-slate-500">
                                        {x.categoria ? `${x.categoria} · ` : ""}
                                        {riassuntoEsercizio(x)}
                                      </span>
                                    </span>
                                  </button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ) : null}
                    </>
                  }
                />
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
