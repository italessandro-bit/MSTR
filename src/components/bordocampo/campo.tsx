"use client";

import type { PostoInCampo } from "@/lib/bordocampo/stato";

export type InfoGiocatore = { numero: number | null; cognome: string; gialli: number };

// Campo da calcio verticale: la nostra porta è in basso.
export function Campo({
  posti,
  info,
  selezionato,
  compatto,
  onTocca,
}: {
  posti: (PostoInCampo | null)[]; // null = posizione nascosta
  info: (id: string) => InfoGiocatore | undefined;
  selezionato?: number | null;
  compatto?: boolean; // posizioni vuote più piccole, per il modulo libero
  onTocca: (indice: number) => void;
}) {
  return (
    <div className="relative mx-auto aspect-[68/96] w-full max-w-md overflow-hidden rounded-2xl bg-emerald-700 shadow-inner">
      {/* Segnature */}
      <div className="pointer-events-none absolute inset-2 rounded-lg border-2 border-white/40" />
      <div className="pointer-events-none absolute left-2 right-2 top-1/2 border-t-2 border-white/40" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[18%] w-[26%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/40" />
      <div className="pointer-events-none absolute left-1/2 top-2 h-[15%] w-[56%] -translate-x-1/2 border-2 border-t-0 border-white/40" />
      <div className="pointer-events-none absolute bottom-2 left-1/2 h-[15%] w-[56%] -translate-x-1/2 border-2 border-b-0 border-white/40" />

      {posti.map((p, i) => {
        if (!p) return null;
        const g = p.persona_id ? info(p.persona_id) : undefined;
        if (!g && compatto) {
          return (
            <button
              key={i}
              type="button"
              onClick={() => onTocca(i)}
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
              className="absolute flex h-9 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-dashed border-white/70 bg-emerald-800/50 text-[10px] font-bold text-white/90"
            >
              {p.sigla}
            </button>
          );
        }
        const attivo = selezionato === i;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onTocca(i)}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            className="absolute flex w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center"
          >
            <span
              className={`relative flex h-11 w-11 items-center justify-center rounded-full border-2 text-base font-black shadow ${
                g
                  ? attivo
                    ? "border-amber-300 bg-amber-300 text-slate-900"
                    : "border-white bg-white text-emerald-800"
                  : "border-dashed border-white/80 bg-emerald-800/60 text-xs text-white"
              }`}
            >
              {g ? (g.numero ?? "–") : "+"}
              {g && g.gialli > 0 ? (
                <span className="absolute -right-1 -top-1 h-4 w-3 rounded-sm border border-amber-600 bg-amber-300" />
              ) : null}
            </span>
            <span className="mt-0.5 max-w-full truncate rounded bg-black/45 px-1.5 text-[11px] font-semibold text-white">
              {g ? g.cognome : p.sigla || "Libero"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
