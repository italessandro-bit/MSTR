// Elementi comuni per mostrare le partite.

export function titoloPartita(societa: string, avversario: string, inCasa: boolean): string {
  return inCasa ? `${societa} – ${avversario}` : `${avversario} – ${societa}`;
}

// Casa: icona della casa verde. Trasferta: icona dell'aereo arancio. Nessuna scritta.
export function CasaTrasferta({ inCasa, scuro = false }: { inCasa: boolean; scuro?: boolean }) {
  const etichetta = inCasa ? "In casa" : "In trasferta";
  return (
    <span
      title={etichetta}
      aria-label={etichetta}
      role="img"
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
        inCasa
          ? scuro
            ? "bg-emerald-500 text-slate-900"
            : "bg-emerald-100 text-emerald-700"
          : scuro
            ? "bg-amber-400 text-slate-900"
            : "bg-amber-100 text-amber-700"
      }`}
    >
      {inCasa ? (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 10a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
        </svg>
      )}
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
