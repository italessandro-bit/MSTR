"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";
import { classiBottone } from "@/components/ui";

export type Esito = { errore?: string; messaggio?: string } | undefined;
export type Azione = (stato: Esito, dati: FormData) => Promise<Esito>;

// Modulo che invia i dati al server e mostra eventuali errori.
// L'invio passa da onSubmit (e non da action) di proposito: con action React
// riporta il modulo ai valori iniziali dopo il salvataggio, e i campi
// mostrerebbero di nuovo i dati vecchi finché non si ricarica la pagina.
export function ModuloAzione({
  azione,
  children,
  testoInvio,
  variante = "primario",
  className = "space-y-4",
}: {
  azione: Azione;
  children: ReactNode;
  testoInvio: string;
  variante?: keyof typeof classiBottone;
  className?: string;
}) {
  const [stato, esegui, inCorso] = useActionState(azione, undefined);

  function invia(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dati = new FormData(evento.currentTarget);
    startTransition(() => esegui(dati));
  }

  return (
    <form onSubmit={invia} className={className}>
      {children}
      {stato?.errore ? (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
          {stato.errore}
        </p>
      ) : null}
      {stato?.messaggio && !inCorso ? (
        <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {stato.messaggio}
        </p>
      ) : null}
      <button type="submit" disabled={inCorso} className={`${classiBottone[variante]} w-full`}>
        {inCorso ? "Attendere…" : testoInvio}
      </button>
    </form>
  );
}

// Variante compatta: campi e tasto piccolo sulla stessa riga (liste modificabili)
export function ModuloCompatto({
  azione,
  children,
  testoInvio,
  tono = "neutro",
  className = "",
  titolo,
}: {
  azione: Azione;
  children?: ReactNode;
  testoInvio: string;
  tono?: "neutro" | "verde" | "rosso";
  className?: string;
  titolo?: string;
}) {
  const [stato, esegui, inCorso] = useActionState(azione, undefined);
  function invia(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dati = new FormData(evento.currentTarget);
    startTransition(() => esegui(dati));
  }
  const toni = {
    neutro: "border-slate-300 bg-white text-slate-700",
    verde: "border-emerald-700 bg-emerald-700 text-white",
    rosso: "border-red-200 bg-white text-red-700",
  };
  return (
    <form onSubmit={invia} className={className}>
      <div className="flex items-center gap-1.5">
        {children}
        <button
          type="submit"
          disabled={inCorso}
          title={titolo}
          aria-label={titolo}
          className={`h-9 shrink-0 rounded-lg border px-2.5 text-xs font-bold disabled:opacity-50 ${toni[tono]}`}
        >
          {inCorso ? "…" : testoInvio}
        </button>
      </div>
      {stato?.errore ? <p role="alert" className="mt-1 text-xs text-red-700">{stato.errore}</p> : null}
    </form>
  );
}
