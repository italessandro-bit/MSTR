"use client";

import { useState } from "react";
import { CampoCalcio, ZoneCampo } from "@/components/campo-calcio";
import { celleValide } from "@/lib/campo";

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
