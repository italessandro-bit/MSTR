import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export const classiBottone = {
  primario:
    "inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60",
  secondario:
    "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60",
  pericolo:
    "inline-flex min-h-11 items-center justify-center rounded-xl border border-red-300 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60",
};

const classiCampo =
  "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

export function Campo({
  etichetta,
  aiuto,
  ...props
}: ComponentProps<"input"> & { etichetta: string; aiuto?: string }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{etichetta}</span>
      <input className={classiCampo} {...props} />
      {aiuto ? <span className="mt-1 block text-xs text-slate-500">{aiuto}</span> : null}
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
      <span className="text-sm font-medium text-slate-700">{etichetta}</span>
      <select className={classiCampo} {...props}>
        {children}
      </select>
    </label>
  );
}

export function AreaTesto({ etichetta, ...props }: ComponentProps<"textarea"> & { etichetta: string }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{etichetta}</span>
      <textarea className={classiCampo} rows={3} {...props} />
    </label>
  );
}

export function Scheda({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>
      {children}
    </div>
  );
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
    <div className="mb-4">
      {indietro ? (
        <Link href={indietro.href} className="text-sm font-medium text-emerald-700">
          ← {indietro.testo}
        </Link>
      ) : null}
      <div className="mt-1 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{titolo}</h1>
          {sottotitolo ? <p className="mt-0.5 text-sm text-slate-600">{sottotitolo}</p> : null}
        </div>
        {azione}
      </div>
    </div>
  );
}

export function Vuoto({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">
      {children}
    </div>
  );
}

export function Etichetta({ children, tono = "neutro" }: { children: ReactNode; tono?: "neutro" | "verde" | "ambra" }) {
  const toni = {
    neutro: "bg-slate-100 text-slate-700",
    verde: "bg-emerald-100 text-emerald-800",
    ambra: "bg-amber-100 text-amber-800",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${toni[tono]}`}>
      {children}
    </span>
  );
}
