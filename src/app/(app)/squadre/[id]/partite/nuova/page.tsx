import { notFound, redirect } from "next/navigation";
import { CampiPartita } from "@/components/campi-partita";
import { ModuloAzione } from "@/components/modulo-azione";
import { Intestazione, Scheda } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { oggiIso } from "@/lib/formato";
import { creaPartita } from "../../../../azioni";
import { uno } from "@/lib/dati";

export default async function NuovaPartita({ params }: PageProps<"/squadre/[id]/partite/nuova">) {
  const { id } = await params;
  const ctx = await richiediSocieta();
  if (!ctx.puoGestire) redirect(`/squadre/${id}/partite`);

  const [{ data: squadra }, { data: competizioni }, { data: ultima }] = await Promise.all([
    ctx.supabase.from("squadra").select("id, nome").eq("id", id).maybeSingle(),
    ctx.supabase.from("competizione").select("nome").eq("stagione_id", ctx.stagione.id).order("nome"),
    // Il formato dell'ultima partita della squadra fa da proposta
    ctx.supabase
      .from("attivita")
      .select("partita (giocatori_per_parte, numero_tempi, durata_tempo_min, rientri_ammessi, max_sostituzioni)")
      .eq("squadra_id", id)
      .eq("tipo", "partita")
    .is("archiviato_il", null)
      .order("data", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!squadra) notFound();
  const formato = (uno(ultima?.partita as unknown) ?? {}) as Record<string, unknown>;

  return (
    <>
      <Intestazione
        titolo="Nuova partita"
        sottotitolo={squadra.nome}
        indietro={{ href: `/squadre/${id}/partite`, testo: squadra.nome }}
      />
      <Scheda>
        <ModuloAzione azione={creaPartita.bind(null, id)} testoInvio="Crea partita">
          <CampiPartita
            valori={{ data: oggiIso(), ...formato }}
            competizioni={(competizioni ?? []).map((c) => c.nome as string)}
          />
        </ModuloAzione>
      </Scheda>
    </>
  );
}
