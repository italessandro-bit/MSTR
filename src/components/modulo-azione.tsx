"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { classiBottone } from "@/components/ui";

export type Esito = { errore?: string; messaggio?: string } | undefined;
export type Azione = (stato: Esito, dati: FormData) => Promise<Esito>;

function Invia({ testo, variante }: { testo: string; variante: keyof typeof classiBottone }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${classiBottone[variante]} w-full`}>
      {pending ? "Attendere…" : testo}
    </button>
  );
}

// Modulo che invia i dati al server e mostra eventuali errori.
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
  const [stato, esegui] = useActionState(azione, undefined);
  return (
    <form action={esegui} className={className}>
      {children}
      {stato?.errore ? (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
          {stato.errore}
        </p>
      ) : null}
      {stato?.messaggio ? (
        <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {stato.messaggio}
        </p>
      ) : null}
      <Invia testo={testoInvio} variante={variante} />
    </form>
  );
}
