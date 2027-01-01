"use client";

import { useState } from "react";
import { CampoMetri } from "@/components/campo-metri";
import { NOMI_FONDO } from "@/lib/luoghi";
import { type Confini, type Fondo, type Misure } from "@/lib/seduta";

const classi = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900";

// Fondo e confini di un campo, con l'anteprima del campo come apparirà.
// Invia "fondo" e "confine_alto", "confine_basso", "confine_sinistra", "confine_destra".
export function FondoEConfini({ misure, fondo, confini }: { misure: Misure; fondo: string | null; confini: Confini | null }) {
  const [f, setF] = useState(fondo ?? "");
  const [c, setC] = useState<Confini>(confini ?? {});
  const campo = (
    <CampoMetri
      misure={{ ...misure, fondo: (f || null) as Fondo | null, confini: c }}
      mostraConfini
      className="w-full rounded-xl"
    />
  );
  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        Fondo
        <select name="fondo" value={f} onChange={(e) => setF(e.target.value)} className={classi}>
          <option value="">—</option>
          {Object.entries(NOMI_FONDO).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="rounded-xl border border-slate-200 bg-slate-50 p-3">
        <legend className="px-1 text-sm font-medium text-slate-700">Cosa c&apos;è attorno</legend>
        <p className="mb-2 text-xs text-slate-500">Per ogni lato, cosa confina col campo (es. Campo 2, recinzione, spogliatoi, parcheggio).</p>
        <Lato nome="confine_alto" etichetta="Dietro la porta in alto" valore={c.alto} onChange={(v) => setC({ ...c, alto: v })} />
        <div className="my-2 grid grid-cols-[1fr_7rem_1fr] items-center gap-2">
          <Lato nome="confine_sinistra" etichetta="A sinistra" valore={c.sinistra} onChange={(v) => setC({ ...c, sinistra: v })} />
          {campo}
          <Lato nome="confine_destra" etichetta="A destra" valore={c.destra} onChange={(v) => setC({ ...c, destra: v })} />
        </div>
        <Lato nome="confine_basso" etichetta="Dietro la porta in basso" valore={c.basso} onChange={(v) => setC({ ...c, basso: v })} />
      </fieldset>
    </div>
  );
}

function Lato({ nome, etichetta, valore, onChange }: { nome: string; etichetta: string; valore?: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-xs font-medium text-slate-600">
      {etichetta}
      <input
        name={nome}
        value={valore ?? ""}
        maxLength={60}
        onChange={(e) => onChange(e.target.value)}
        placeholder="—"
        className="mt-0.5 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
      />
    </label>
  );
}
