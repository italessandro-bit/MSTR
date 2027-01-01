"use client";

import { useState } from "react";
import { Allegati } from "@/components/allegati";
import { EditorEsercizio } from "@/components/editor-esercizio";
import { misureDefault, type Esercizio } from "@/lib/seduta";

// Disegno, link e immagini di un esercizio della libreria.
// Il campo su cui si disegna si sceglie tra le misure tipiche.
export function EditorLibreria({ iniziale, societaId, esercizioId }: { iniziale: Esercizio; societaId: string; esercizioId: string }) {
  const [e, setE] = useState<Esercizio>(iniziale);
  const formato = e.campo.larghezza >= 68 ? 11 : e.campo.larghezza >= 50 ? 9 : e.campo.larghezza >= 40 ? 7 : 5;
  return (
    <div className="space-y-3">
      <input type="hidden" name="esercizio" value={JSON.stringify(e)} />
      <div className="flex items-center gap-1.5 text-xs">
        <span className="font-semibold text-slate-600">Campo del disegno:</span>
        {[11, 9, 7, 5].map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => {
              if (f === formato) return;
              if ((e.area || e.elementi.length) && !confirm("Cambiando campo lo spazio e il disegno ripartono da zero. Procedere?")) return;
              setE({ ...e, campo: misureDefault(f), area: null, elementi: [] });
            }}
            className={`rounded-full border px-2.5 py-1 font-bold ${f === formato ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white"}`}
          >
            a {f}
          </button>
        ))}
      </div>
      <EditorEsercizio key={e.campo.larghezza} valore={e} onChange={setE} porzione={null} />
      <Allegati
        societaId={societaId}
        cartella={esercizioId}
        link={e.link ?? []}
        onLink={(link) => setE({ ...e, link })}
        immagini={e.immagini ?? []}
        onImmagini={(immagini) => setE({ ...e, immagini })}
      />
    </div>
  );
}
