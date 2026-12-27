"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Barra fissa in basso nell'area della squadra: Allenamenti · Home · Partite.
export function BarraSquadra({ squadraId }: { squadraId: string }) {
  const percorso = usePathname();
  const base = `/squadre/${squadraId}`;
  const sezione = percorso.startsWith(`${base}/allenamenti`)
    ? "allenamenti"
    : percorso.startsWith(`${base}/partite`)
      ? "partite"
      : "home";

  return (
    <nav
      aria-label="Sezioni della squadra"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto grid max-w-3xl grid-cols-3 items-end px-4 pb-2 pt-1.5">
        <Voce href={`${base}/allenamenti`} attiva={sezione === "allenamenti"} etichetta="Allenamenti">
          <IconaAllenamenti />
        </Voce>
        <div className="flex justify-center">
          <Link
            href={base}
            aria-label="Home della squadra"
            aria-current={sezione === "home" ? "page" : undefined}
            className={`-mt-7 flex h-16 w-16 flex-col items-center justify-center rounded-full shadow-lg ring-4 ring-white transition active:scale-95 ${
              sezione === "home" ? "bg-emerald-700 text-white" : "bg-slate-800 text-white"
            }`}
          >
            <IconaHome />
            <span className="text-[10px] font-bold">Home</span>
          </Link>
        </div>
        <Voce href={`${base}/partite`} attiva={sezione === "partite"} etichetta="Partite">
          <IconaPallone />
        </Voce>
      </div>
    </nav>
  );
}

function Voce({
  href,
  attiva,
  etichetta,
  children,
}: {
  href: string;
  attiva: boolean;
  etichetta: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={attiva ? "page" : undefined}
      className={`mx-auto flex w-24 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-xs font-bold transition active:scale-95 ${
        attiva ? "bg-emerald-50 text-emerald-800" : "text-slate-500"
      }`}
    >
      {children}
      {etichetta}
    </Link>
  );
}

function IconaHome() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 9v11h13V9" strokeLinejoin="round" />
      <path d="M10 20v-5.5h4V20" strokeLinejoin="round" />
    </svg>
  );
}

// Cono da allenamento
function IconaAllenamenti() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M10 3h4l4.5 15h-13Z" strokeLinejoin="round" />
      <path d="M7.6 11h8.8" />
      <path d="M3 21h18" strokeLinecap="round" />
    </svg>
  );
}

function IconaPallone() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="m12 7.5 4 2.9-1.5 4.6h-5L8 10.4Z" strokeLinejoin="round" />
      <path d="M12 3v4.5M16 10.4l4.4-1.6M14.5 15l2.8 4M9.5 15l-2.8 4M8 10.4 3.6 8.8" />
    </svg>
  );
}
