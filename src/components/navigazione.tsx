"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

// Due tasti in cima alla pagina:
// - Indietro: torna alla pagina da cui si è arrivati (come il tasto del telefono);
// - la pagina a cui appartiene questa funzione (es. la squadra, la partita).
export function Navigazione({ pagina }: { pagina: { href: string; testo: string } }) {
  const router = useRouter();

  function indietro() {
    // Pagina aperta direttamente (link, preferiti): non c'è nulla a cui tornare
    const daQuestaApp = document.referrer.startsWith(window.location.origin);
    if (window.history.length > 1 && (daQuestaApp || document.referrer === "")) router.back();
    else router.push(pagina.href);
  }

  return (
    <div className="flex items-center gap-2 text-sm font-semibold">
      <button
        type="button"
        onClick={indietro}
        className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white py-1 pl-2 pr-3 text-slate-800 active:scale-95"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        Indietro
      </button>
      <Link
        href={pagina.href}
        className="inline-flex min-w-0 items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-emerald-800 active:scale-95"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 10a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
        <span className="truncate">{pagina.testo}</span>
      </Link>
    </div>
  );
}
