"use client";

import { useState } from "react";
import { ICONE_LAVORO, IconaLavoro } from "@/components/icona-lavoro";

// Scelta dell'icona di una voce (nel modulo come campo "icona").
// Le icone già usate da altre voci non si possono scegliere.
export function SceltaIcona({ iniziale, usate }: { iniziale: string | null; usate: Record<string, string> }) {
  const libere = Object.keys(ICONE_LAVORO).filter((k) => !usate[k] || k === iniziale);
  const [icona, setIcona] = useState(iniziale ?? libere[0] ?? "circle-dot");
  const [aperto, setAperto] = useState(false);
  return (
    <span className="relative shrink-0">
      <input type="hidden" name="icona" value={icona} />
      <button
        type="button"
        onClick={() => setAperto(!aperto)}
        className="flex h-9 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800"
        aria-label="Scegli l'icona"
        aria-expanded={aperto}
      >
        <IconaLavoro icona={icona} className="h-5 w-5" />
      </button>
      {aperto ? (
        <span className="absolute left-0 top-11 z-20 block w-[17.5rem] rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          <span className="grid grid-cols-7 gap-1">
            {Object.keys(ICONE_LAVORO).map((k) => {
              const occupata = usate[k] && k !== iniziale;
              return (
                <button
                  key={k}
                  type="button"
                  disabled={Boolean(occupata)}
                  title={occupata ? `Già usata: ${usate[k]}` : undefined}
                  onClick={() => {
                    setIcona(k);
                    setAperto(false);
                  }}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                    k === icona ? "bg-slate-900 text-white" : occupata ? "text-slate-300" : "text-slate-700 hover:bg-slate-100"
                  }`}
                  aria-label={occupata ? `${k} (già usata da ${usate[k]})` : k}
                >
                  <IconaLavoro icona={k} className="h-4.5 w-4.5" />
                </button>
              );
            })}
          </span>
          <span className="mt-1.5 block text-[10px] text-slate-500">Le icone chiare sono già usate da altre voci.</span>
        </span>
      ) : null}
    </span>
  );
}
