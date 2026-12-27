"use client";

import { useState } from "react";
import { POSIZIONI, RUOLI } from "@/lib/ruoli";
import { Scelta } from "@/components/ui";

// Ruolo (uno) e posizioni in ordine di preferenza: la prima toccata è la preferita.
export function CampiRuoloPosizioni({
  ruolo,
  posizioni = [],
}: {
  ruolo?: string | null;
  posizioni?: string[];
}) {
  const [scelte, setScelte] = useState<string[]>(posizioni);
  const tocca = (sigla: string) =>
    setScelte((attuali) => (attuali.includes(sigla) ? attuali.filter((s) => s !== sigla) : [...attuali, sigla]));

  return (
    <>
      <Scelta etichetta="Ruolo" name="ruolo" defaultValue={ruolo ?? ""}>
        <option value="">— Non indicato —</option>
        {RUOLI.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </Scelta>
      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Posizioni, in ordine di preferenza</legend>
        <p className="mb-2 text-xs text-slate-500">
          Tocca le posizioni partendo dalla preferita; tocca di nuovo per toglierne una.
        </p>
        {scelte.map((s) => (
          <input key={s} type="hidden" name="posizioni" value={s} />
        ))}
        <div className="space-y-2">
          {POSIZIONI.map((g) => (
            <div key={g.gruppo} className="flex flex-wrap gap-2">
              {g.voci.map((v) => {
                const ordine = scelte.indexOf(v.sigla);
                const attiva = ordine >= 0;
                return (
                  <button
                    key={v.sigla}
                    type="button"
                    title={v.nome}
                    aria-pressed={attiva}
                    onClick={() => tocca(v.sigla)}
                    className={`relative inline-flex min-h-10 min-w-12 items-center justify-center rounded-lg border px-2.5 text-sm font-semibold select-none ${
                      attiva ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    {v.sigla}
                    {attiva ? (
                      <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[11px] font-bold text-slate-900">
                        {ordine + 1}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        {scelte.length > 0 ? (
          <p className="mt-2 text-xs text-slate-600">Ordine: {scelte.join(" → ")}</p>
        ) : null}
      </fieldset>
    </>
  );
}
