"use client";

import { useState } from "react";
import { EditorPorzione } from "@/components/editor-esercizio";
import type { CampoConLuogo } from "@/lib/luoghi";
import { misureCampo, misuraTesto, type Rettangolo } from "@/lib/seduta";

const classiSelect = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900";

export function CampoEPorzioneClient({
  campi,
  valore,
  porzione,
}: {
  campi: CampoConLuogo[];
  valore: string | null;
  porzione: Rettangolo | null;
}) {
  const [campoId, setCampoId] = useState(valore ?? (campi.length === 1 ? campi[0].id : ""));
  const [aperto, setAperto] = useState(Boolean(porzione));
  const scelto = campi.find((c) => c.id === campoId) ?? null;
  const misure = misureCampo(scelto);
  const perLuogo = new Map<string, { nome: string; campi: CampoConLuogo[] }>();
  for (const c of campi) {
    const k = c.luogo?.id ?? "-";
    const g = perLuogo.get(k) ?? { nome: c.luogo?.nome ?? "Senza luogo", campi: [] };
    g.campi.push(c);
    perLuogo.set(k, g);
  }
  return (
    <div className="space-y-2">
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Luogo e campo</span>
        <select name="campo" required value={campoId} onChange={(e) => setCampoId(e.target.value)} className={classiSelect}>
          <option value="" disabled>
            Scegli…
          </option>
          {[...perLuogo.values()].map((g) => (
            <optgroup key={g.nome} label={g.nome}>
              {g.campi.map((c) => (
                <option key={c.id} value={c.id}>
                  {g.nome} – {c.nome}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {campoId ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <button type="button" onClick={() => setAperto((a) => !a)} className="flex w-full items-center justify-between text-sm">
            <span className="font-medium text-slate-700">Parte di campo</span>
            <span className="text-slate-500">
              {aperto ? "Chiudi ▴" : `${porzione && campoId === valore ? misuraTesto(porzione) : "Scegli"} ▾`}
            </span>
          </button>
          {/* resta montato anche chiuso, così non si perde la scelta; cambiando campo riparte */}
          <div className={aperto ? "mt-2" : "hidden"}>
            <EditorPorzione key={campoId} misure={misure} iniziale={campoId === valore ? porzione : null} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
