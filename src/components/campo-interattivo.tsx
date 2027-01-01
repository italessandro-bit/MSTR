"use client";

import { useState } from "react";
import { CampoCalcio, FormazioneCampo, ZoneCampo } from "@/components/campo-calcio";
import { celleValide } from "@/lib/campo";

type Voce = { id: string; testo: string; zone: number[] };

const classiInput =
  "block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

// Una domanda della classificazione: pulsanti a scelta singola (con "Non so")
// o multipla. Se le risposte hanno zone, accanto c'è il campo: mostra le zone
// scelte e si può toccare una zona per scegliere la risposta corrispondente.
export function DomandaCampo({
  name,
  nome,
  aiuto,
  multipla,
  voci,
  scelti: iniziali,
}: {
  name: string;
  nome: string;
  aiuto: string | null;
  multipla: boolean;
  voci: Voce[];
  scelti: string[];
}) {
  const [scelti, setScelti] = useState<string[]>(iniziali);
  const conZone = voci.some((v) => v.zone.length > 0);

  function scegli(id: string) {
    if (multipla) setScelti((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    else setScelti(id ? [id] : []);
  }
  // Tocco sul campo: la prima risposta che comprende quella zona
  function toccaZona(c: number) {
    const v = voci.find((x) => x.zone.includes(c));
    if (v) scegli(v.id);
  }

  const colori: Record<number, string> = {};
  for (const v of voci) if (scelti.includes(v.id)) for (const c of v.zone) colori[c] = "bg-amber-300/70";

  const tipo = multipla ? "checkbox" : "radio";
  const pulsanti = [...voci, ...(multipla ? [] : [{ id: "", testo: "Non so", zone: [] }])];

  return (
    <div className="flex gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
          {nome}
          {multipla ? <span className="ml-1 font-normal normal-case text-slate-400">· anche più di una</span> : null}
        </p>
        {aiuto ? <p className="text-xs text-slate-500">{aiuto}</p> : null}
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {pulsanti.map((v) => {
            const attivo = v.id ? scelti.includes(v.id) : scelti.length === 0;
            return (
              <label key={v.id || "nessuno"} className="cursor-pointer">
                <input
                  type={tipo}
                  name={name}
                  value={v.id}
                  checked={attivo}
                  onChange={() => scegli(v.id)}
                  className="peer sr-only"
                />
                <span
                  className={`block rounded-full border px-3 py-1.5 text-xs font-semibold peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-600/40 ${
                    v.id
                      ? attivo
                        ? "border-emerald-700 bg-emerald-700 text-white"
                        : "border-slate-300 bg-white text-slate-700"
                      : attivo
                        ? "border-dashed border-slate-300 bg-slate-100 text-slate-600"
                        : "border-dashed border-slate-300 bg-white text-slate-400"
                  }`}
                >
                  {v.testo}
                  {v.zone.length ? <span className={`ml-1 ${attivo ? "text-emerald-200" : "text-emerald-600"}`}>⌖</span> : null}
                </span>
              </label>
            );
          })}
        </div>
      </div>
      {conZone ? (
        <CampoCalcio piccolo className="w-20 shrink-0 self-start">
          <ZoneCampo colori={colori} onTocca={toccaZona} />
        </CampoCalcio>
      ) : null}
    </div>
  );
}

// Scelta del modulo con la formazione disegnata sul campo
export function ModuloConCampo({
  name,
  valore,
  moduli,
  giocatori,
  vuoto,
}: {
  name: string;
  valore: string | null;
  moduli: string[];
  giocatori: number;
  vuoto: string;
}) {
  const [modulo, setModulo] = useState(valore ?? "");
  return (
    <div className="flex items-start gap-3">
      <select name={name} value={modulo} onChange={(e) => setModulo(e.target.value)} className={classiInput}>
        <option value="">{vuoto}</option>
        {moduli.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <CampoCalcio piccolo className="w-20 shrink-0">
        <FormazioneCampo modulo={modulo || null} giocatori={giocatori} />
      </CampoCalcio>
    </div>
  );
}

// Editor delle zone di una risposta (pagina Classificazione del gioco):
// campo piccolo che si apre per toccare le celle. Invia "zone" come JSON.
export function EditorZone({ zone: iniziali }: { zone: number[] }) {
  const [zone, setZone] = useState<number[]>(iniziali);
  const [aperto, setAperto] = useState(false);
  const colori: Record<number, string> = {};
  for (const c of zone) colori[c] = "bg-amber-300/80";

  function tocca(c: number) {
    setZone((z) => celleValide(z.includes(c) ? z.filter((x) => x !== c) : [...z, c]));
  }

  return (
    <>
      <input type="hidden" name="zone" value={JSON.stringify(zone)} />
      <button
        type="button"
        onClick={() => setAperto((a) => !a)}
        title="Zone del campo"
        aria-label="Zone del campo"
        className="shrink-0"
      >
        <CampoCalcio piccolo className={`w-7 ${zone.length ? "" : "opacity-40"}`}>
          <ZoneCampo colori={colori} />
        </CampoCalcio>
      </button>
      {aperto ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={() => setAperto(false)}>
          <div className="w-64 rounded-2xl bg-white p-3 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <p className="mb-1 text-sm font-bold">Zone del campo</p>
            <p className="mb-2 text-xs text-slate-500">Tocca le zone. La squadra attacca verso l&apos;alto.</p>
            <CampoCalcio className="w-full">
              <ZoneCampo colori={colori} onTocca={tocca} griglia />
            </CampoCalcio>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => setZone([])} className="h-9 flex-1 rounded-lg border border-slate-300 text-xs font-bold">
                Nessuna zona
              </button>
              <button type="button" onClick={() => setAperto(false)} className="h-9 flex-1 rounded-lg bg-emerald-700 text-xs font-bold text-white">
                Fatto
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">Poi premi ✓ per salvare la risposta.</p>
          </div>
        </div>
      ) : null}
    </>
  );
}
