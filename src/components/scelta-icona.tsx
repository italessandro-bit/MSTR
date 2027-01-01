"use client";

import { useState } from "react";
import { ICONE_LAVORO, IconaLavoro } from "@/components/icona-lavoro";

// Scelta dell'icona di una voce (nel modulo come campo "icona")
export function SceltaIcona({ iniziale }: { iniziale: string | null }) {
  const [icona, setIcona] = useState(iniziale ?? "circle-dot");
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
        <span className="absolute left-0 top-11 z-20 grid w-[17rem] grid-cols-7 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          {Object.keys(ICONE_LAVORO).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setIcona(k);
                setAperto(false);
              }}
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${k === icona ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"}`}
              aria-label={k}
            >
              <IconaLavoro icona={k} className="h-4.5 w-4.5" />
            </button>
          ))}
        </span>
      ) : null}
    </span>
  );
}
