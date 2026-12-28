// Elementi comuni per mostrare le partite.

export function titoloPartita(societa: string, avversario: string, inCasa: boolean): string {
  return inCasa ? `${societa} – ${avversario}` : `${avversario} – ${societa}`;
}

// Casa: icona della casa verde. Trasferta: icona del pullman arancio.
export function CasaTrasferta({ inCasa, scuro = false }: { inCasa: boolean; scuro?: boolean }) {
  const etichetta = inCasa ? "In casa" : "In trasferta";
  return (
    <span
      title={etichetta}
      aria-label={etichetta}
      className={`flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl ${
        inCasa
          ? scuro
            ? "bg-emerald-500 text-slate-900"
            : "bg-emerald-100 text-emerald-800"
          : scuro
            ? "bg-amber-400 text-slate-900"
            : "bg-amber-100 text-amber-800"
      }`}
    >
      {inCasa ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 10.5 12 3l9 7.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5.5 9v11h13V9" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="4" y="4" width="16" height="13" rx="2.5" />
          <path d="M4 11h16M8 4v7M16 4v7" />
          <circle cx="8" cy="19.5" r="1.5" />
          <circle cx="16" cy="19.5" r="1.5" />
        </svg>
      )}
      <span className="text-[8px] font-bold uppercase leading-none">{inCasa ? "Casa" : "Fuori"}</span>
    </span>
  );
}

// Risultato ricavato dalle note ("... Risultato CG Bresso 3-3 Juvenilia"),
// finché non arriverà dagli eventi del Bordocampo.
export function risultatoDaNote(note: string | null, inCasa: boolean): { testo: string; esito: "V" | "N" | "P" } | null {
  const m = note?.match(/Risultato\D*?(\d+)-(\d+)/);
  if (!m) return null;
  const casa = Number(m[1]);
  const ospiti = Number(m[2]);
  const noi = inCasa ? casa : ospiti;
  const loro = inCasa ? ospiti : casa;
  return { testo: `${casa}-${ospiti}`, esito: noi > loro ? "V" : noi === loro ? "N" : "P" };
}

export function BadgeRisultato({ r }: { r: { testo: string; esito: "V" | "N" | "P" } }) {
  const toni = { V: "bg-emerald-600 text-white", N: "bg-slate-500 text-white", P: "bg-red-600 text-white" };
  return (
    <span className={`shrink-0 rounded-lg px-2 py-1 text-sm font-black tabular-nums ${toni[r.esito]}`}>{r.testo}</span>
  );
}
