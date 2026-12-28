import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

// Componenti di base del tema MSTR (docs/LINEE-GUIDA-GRAFICHE.md).
// Colori solo dai nomi del tema (src/app/globals.css), mai codici colore.

/** Pulsanti di azione a parallelogramma. Le forme sono in globals.css (.pulsante). */
export const classiBottone = {
  /** Azione principale, nel colore di accento. Uno solo per schermata o modulo. */
  primario: "pulsante pulsante-primario",
  /** Secondo pulsante forte, nel colore scuro della barra in basso. */
  forte: "pulsante pulsante-forte",
  secondario: "pulsante pulsante-secondario",
  /** Eliminazioni: mai pieno, testo e contorno rossi. Chiedere sempre conferma. */
  pericolo: "pulsante pulsante-pericolo",
};

const classiCampo =
  "mt-1 block min-h-12 w-full rounded-none border-2 border-testo-2 bg-sfondo px-3 py-2 text-base text-testo focus:border-accento";

const classiEtichettaCampo = "text-base text-testo";

export function Campo({
  etichetta,
  aiuto,
  ...props
}: ComponentProps<"input"> & { etichetta: string; aiuto?: string }) {
  return (
    <label className="block">
      <span className={classiEtichettaCampo}>{etichetta}</span>
      <input className={classiCampo} {...props} />
      {aiuto ? <span className="mt-1 block text-sm text-testo-2">{aiuto}</span> : null}
    </label>
  );
}

export function Scelta({
  etichetta,
  children,
  ...props
}: ComponentProps<"select"> & { etichetta: string }) {
  return (
    <label className="block">
      <span className={classiEtichettaCampo}>{etichetta}</span>
      <select className={classiCampo} {...props}>
        {children}
      </select>
    </label>
  );
}

export function AreaTesto({ etichetta, ...props }: ComponentProps<"textarea"> & { etichetta: string }) {
  return (
    <label className="block">
      <span className={classiEtichettaCampo}>{etichetta}</span>
      <textarea className={classiCampo} rows={3} {...props} />
    </label>
  );
}

/** Riquadro sobrio per i moduli: angoli vivi, nessuna ombra. */
export function Scheda({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`border border-linea bg-sfondo p-4 ${className}`}>{children}</div>;
}

export function Intestazione({
  titolo,
  sottotitolo,
  indietro,
  azione,
}: {
  titolo: string;
  sottotitolo?: string;
  indietro?: { href: string; testo: string };
  azione?: ReactNode;
}) {
  return (
    <div className="mb-5">
      {indietro ? (
        <Link
          href={indietro.href}
          className="inline-flex min-h-12 items-center text-base text-accento-testo underline-offset-4 hover:underline"
        >
          ← {indietro.testo}
        </Link>
      ) : null}
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="titolo text-[40px] break-words text-testo">{titolo}</h1>
          {sottotitolo ? <p className="mt-1 text-base break-words text-testo-2">{sottotitolo}</p> : null}
        </div>
        {azione}
      </div>
    </div>
  );
}

export function Vuoto({ children }: { children: ReactNode }) {
  return (
    <div className="border-2 border-dashed border-linea p-6 text-center text-base text-testo-2">{children}</div>
  );
}

/** Etichetta breve. Il significato è sempre nella parola, mai nel solo colore. */
export function Etichetta({
  children,
  tono = "neutro",
}: {
  children: ReactNode;
  tono?: "neutro" | "accento" | "avviso";
}) {
  const toni = {
    neutro: "border border-linea text-testo-2",
    accento: "border border-tenue bg-tenue text-testo",
    avviso: "border border-testo text-testo",
  };
  return <span className={`inline-flex items-center px-2 py-0.5 text-sm ${toni[tono]}`}>{children}</span>;
}

/** Marchio MSTR: due barre inclinate seguite da "MSTR" in 800 corsivo. Prende il colore del testo. */
export function Marchio({ className = "" }: { className?: string }) {
  return (
    <span role="img" aria-label="MSTR" className={`inline-flex items-center gap-[0.3em] ${className}`}>
      <span aria-hidden="true" className="flex gap-[0.12em]">
        <span className="block h-[0.8em] w-[0.2em] -skew-x-[18deg] bg-current" />
        <span className="block h-[0.8em] w-[0.2em] -skew-x-[18deg] bg-current" />
      </span>
      <span aria-hidden="true" className="titolo">
        MSTR
      </span>
    </span>
  );
}
