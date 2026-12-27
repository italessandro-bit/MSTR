"use client";

import type { ReactNode } from "react";

// Pannello che sale dal basso, comodo da usare con il pollice.
export function Foglio({
  titolo,
  onChiudi,
  children,
}: {
  titolo: string;
  onChiudi: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={titolo}>
      <button type="button" aria-label="Chiudi" className="absolute inset-0 bg-black/40" onClick={onChiudi} />
      <div className="relative max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white px-4 pb-8 pt-3 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300" />
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">{titolo}</h2>
          <button type="button" onClick={onChiudi} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-slate-500">
            Chiudi
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function BottoneGrande({
  children,
  onClick,
  tono = "neutro",
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  tono?: "neutro" | "verde" | "giallo" | "rosso" | "blu";
  disabled?: boolean;
}) {
  const toni = {
    neutro: "border-slate-300 bg-white text-slate-900",
    verde: "border-emerald-700 bg-emerald-700 text-white",
    giallo: "border-amber-400 bg-amber-300 text-amber-950",
    rosso: "border-red-600 bg-red-600 text-white",
    blu: "border-sky-600 bg-sky-600 text-white",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-14 w-full items-center justify-center rounded-2xl border px-3 text-base font-bold active:scale-[0.98] disabled:opacity-40 ${toni[tono]}`}
    >
      {children}
    </button>
  );
}
