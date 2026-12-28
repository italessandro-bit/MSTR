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
        <p role="alert" className="border-2 border-rosso px-3 py-2 text-base text-rosso">
          <span aria-hidden="true">✕ </span>
          {stato.errore}
        </p>
      ) : null}
      {stato?.messaggio && !inCorso ? (
        <p role="status" className="bg-tenue px-3 py-2 text-base text-testo">
          <span aria-hidden="true">✓ </span>
          {stato.messaggio}
        </p>
      ) : null}
      <button type="submit" disabled={inCorso} className={`${classiBottone[variante]} w-full`}>
        {inCorso ? "Attendere…" : testoInvio}
      </button>
    </form>
  );
}
