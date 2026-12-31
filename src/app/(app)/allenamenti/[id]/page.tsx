import Link from "next/link";
import { notFound } from "next/navigation";
import { Orario, SceltaCampo } from "@/components/campi-allenamento";
import { ModuloAzione } from "@/components/modulo-azione";
import { AreaTesto, Campo, Etichetta, Intestazione, Scheda } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { caricaCampi, nomeCampo } from "@/lib/luoghi";
import { lunediDi } from "@/lib/assenze";
import { aggiornaAllenamento, annullaAttivita } from "../../azioni";

const dataLunga = new Intl.DateTimeFormat("it-IT", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export default async function SchedaAllenamento({ params }: PageProps<"/allenamenti/[id]">) {
  const { id } = await params;
  const ctx = await richiediSocieta();
  const [{ data: att }, campi] = await Promise.all([
    ctx.supabase
      .from("attivita")
      .select("id, data, ora, ora_fine, stato, note, programma_id, campo_id, squadra (id, nome), campo (nome, luogo (nome))")
      .eq("id", id)
      .eq("tipo", "allenamento")
      .maybeSingle(),
    caricaCampi(ctx.supabase),
  ]);
  if (!att) notFound();
  const squadra = att.squadra as unknown as { id: string; nome: string };
  const campo = att.campo as unknown as { nome: string; luogo: { nome: string } | null } | null;
  const annullato = att.stato === "annullata";

  return (
    <>
      <Intestazione
        titolo="Allenamento"
        sottotitolo={squadra.nome}
        indietro={{ href: `/squadre/${squadra.id}/allenamenti`, testo: "Allenamenti" }}
      />

      <Scheda className={`mb-4 ${annullato ? "opacity-60" : ""}`}>
        <p className="text-lg font-bold capitalize">{dataLunga.format(new Date(`${att.data}T00:00:00Z`))}</p>
        <p className="text-base text-slate-700">
          {String(att.ora ?? "").slice(0, 5)}–{String(att.ora_fine ?? "").slice(0, 5)}
        </p>
        <p className="mt-1 text-sm text-slate-600">{nomeCampo(campo)}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {annullato ? <Etichetta tono="ambra">Annullato</Etichetta> : null}
          <Etichetta>{att.programma_id ? "Da programma ricorrente" : "Allenamento singolo"}</Etichetta>
        </div>
        {att.note ? <p className="mt-2 text-sm text-slate-700">{att.note}</p> : null}
      </Scheda>

      <div className="mb-5 grid grid-cols-2 gap-3">
        <Link
          href={`/squadre/${squadra.id}/presenze?dal=${lunediDi(att.data as string)}`}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm active:scale-[0.99]"
        >
          <p className="font-bold">Presenze</p>
          <p className="text-sm text-slate-500">Assenze preavvisate ›</p>
        </Link>
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-4">
          <p className="font-bold">Seduta</p>
          <p className="text-sm text-slate-500">In arrivo</p>
        </div>
      </div>

      <details className="mb-3 rounded-2xl border border-slate-200 bg-white" open={!annullato}>
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-slate-700">
          Modifica o sposta
        </summary>
        <div className="border-t border-slate-200 p-4">
          {campi.length === 0 ? (
            <p className="text-sm text-slate-600">
              Nessun campo disponibile.{" "}
              <Link href="/societa/luoghi" className="font-semibold text-emerald-700">
                Aggiungi luoghi e campi
              </Link>
            </p>
          ) : (
            <ModuloAzione azione={aggiornaAllenamento.bind(null, id)} testoInvio="Salva modifiche">
              <p className="text-xs text-slate-500">
                Le modifiche valgono solo per questo allenamento, non per il resto del programma.
              </p>
              <Campo etichetta="Data" name="data" type="date" required defaultValue={att.data as string} />
              <Orario ora={att.ora as string | null} oraFine={att.ora_fine as string | null} />
              <SceltaCampo campi={campi} valore={att.campo_id as string | null} />
              <AreaTesto etichetta="Note" name="note" defaultValue={(att.note as string | null) ?? ""} />
            </ModuloAzione>
          )}
        </div>
      </details>

      <ModuloAzione
        azione={annullaAttivita.bind(null, id)}
        testoInvio={annullato ? "Ripristina l'allenamento" : "Annulla questo allenamento"}
        variante={annullato ? "secondario" : "pericolo"}
      >
        <input type="hidden" name="annulla" value={annullato ? "no" : "si"} />
      </ModuloAzione>
    </>
  );
}
