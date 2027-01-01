"use client";

import { useState } from "react";
import { EditorLavoro } from "@/components/editor-lavoro";
import type { Catalogo } from "@/lib/categorie-lavoro";
import { misureDefault, stazioneVuota, type Esercizio } from "@/lib/seduta";

// Un esercizio della libreria: stesse stazioni, squadre, disegno, link e
// immagini di quelli degli allenamenti, ma senza ragazzi né mister.
// Il campo su cui si disegna si sceglie tra le misure tipiche.
export function EditorLibreria({
  iniziale,
  societaId,
  esercizioId,
  catalogo,
}: {
  iniziale: Esercizio;
  societaId: string;
  esercizioId: string;
  catalogo: Catalogo;
}) {
  const [e, setE] = useState<Esercizio>(iniziale);
  const formato = e.campo.larghezza >= 68 ? 11 : e.campo.larghezza >= 50 ? 9 : e.campo.larghezza >= 40 ? 7 : 5;
  return (
    <div className="space-y-3">
      <input type="hidden" name="esercizio" value={JSON.stringify(e)} />
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="font-semibold text-slate-600">Campo del disegno:</span>
        {[11, 9, 7, 5].map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => {
              if (f === formato) return;
              const disegnato = e.stazioni.some((s) => s.area || s.elementi.length);
              if (disegnato && !confirm("Cambiando campo spazi e disegni ripartono da zero. Procedere?")) return;
              const m = misureDefault(f);
              setE({ ...e, campo: m, stazioni: e.stazioni.map((s) => ({ ...stazioneVuota(m), titolo: s.titolo, tipo: s.tipo, perGruppo: s.perGruppo, squadre: s.squadre, jolly: s.jolly })) });
            }}
            className={`rounded-full border px-2.5 py-1 font-bold ${f === formato ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white"}`}
          >
            a {f}
          </button>
        ))}
      </div>
      <EditorLavoro
        key={e.campo.larghezza}
        valore={e}
        onChange={setE}
        colore="#047857"
        porzione={null}
        ragazzi={null}
        staff={null}
        societaId={societaId}
        cartella={esercizioId}
        catalogo={catalogo}
      />
    </div>
  );
}
