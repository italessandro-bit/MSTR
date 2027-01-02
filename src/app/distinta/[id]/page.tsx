import { notFound } from "next/navigation";
import { EditorDistinta, type GiocatoreDistinta, type StaffDistinta } from "@/components/distinta";
import { richiediSocieta } from "@/lib/contesto";
import { uno } from "@/lib/dati";

export const metadata = { title: "Distinta di gara · MSTR" };

// Distinta di gara della nostra squadra, generata da convocazioni e piano gara
export default async function PaginaDistinta({ params }: PageProps<"/distinta/[id]">) {
  const { id } = await params;
  const ctx = await richiediSocieta();

  const { data: att } = await ctx.supabase
    .from("attivita")
    .select("id, data, ora, squadra (id, nome, squadra_stagione (stagione_id, categoria (nome))), partita (avversario, in_casa, competizione (nome))")
    .eq("id", id)
    .eq("tipo", "partita")
    .maybeSingle();
  if (!att) notFound();
  const squadra = att.squadra as unknown as { id: string; nome: string; squadra_stagione: { stagione_id: string; categoria: { nome: string } | null }[] };
  const partita = uno(att.partita as unknown) as { avversario: string; in_casa: boolean; competizione: unknown } | null;
  if (!partita) notFound();

  const [{ data: righe }, { data: righeStaff }] = await Promise.all([
    ctx.supabase
      .from("partecipazione")
      .select("id, numero_maglia, titolare, fascia, persona (id, nome, cognome, data_nascita, numero_tessera, profilo_giocatore (ruolo))")
      .eq("attivita_id", id)
      .eq("convocato", true),
    ctx.supabase
      .from("appartenenza")
      .select("persona (id, nome, cognome, data_nascita, numero_tessera), ruolo_staff (nome, ordine)")
      .eq("squadra_id", squadra.id)
      .eq("tipo", "staff")
      .is("archiviato_il", null)
      .lte("data_inizio", att.data as string)
      .or(`data_fine.is.null,data_fine.gte.${att.data as string}`),
  ]);

  type Riga = {
    id: string;
    numero_maglia: number | null;
    titolare: boolean;
    fascia: "capitano" | "vice" | null;
    persona: { id: string; nome: string; cognome: string; data_nascita: string | null; numero_tessera: string | null; profilo_giocatore: unknown };
  };
  const giocatori: GiocatoreDistinta[] = ((righe ?? []) as unknown as Riga[]).map((r) => ({
    partecipazione: r.id,
    nome: r.persona.nome,
    cognome: r.persona.cognome,
    nascita: r.persona.data_nascita,
    tessera: r.persona.numero_tessera,
    ruolo: (uno(r.persona.profilo_giocatore) as { ruolo: string | null } | null)?.ruolo ?? null,
    numero: r.numero_maglia,
    titolare: r.titolare,
    fascia: r.fascia,
  }));

  type RigaStaff = { persona: { id: string; nome: string; cognome: string; data_nascita: string | null; numero_tessera: string | null } | null; ruolo_staff: { nome: string; ordine: number } | null };
  const visti = new Set<string>();
  const staff: StaffDistinta[] = ((righeStaff ?? []) as unknown as RigaStaff[])
    .filter((r) => r.persona && !visti.has(r.persona.id) && visti.add(r.persona.id))
    .sort((a, b) => (uno(a.ruolo_staff)?.ordine ?? 99) - (uno(b.ruolo_staff)?.ordine ?? 99))
    .map((r) => ({ nome: r.persona!.nome, cognome: r.persona!.cognome, ruolo: uno(r.ruolo_staff)?.nome ?? "Staff", tessera: r.persona!.numero_tessera }));

  const categoria = squadra.squadra_stagione?.find((c) => c.stagione_id === ctx.stagione.id)?.categoria?.nome ?? squadra.nome;
  const competizione = (uno(partita.competizione) as { nome: string } | null)?.nome ?? null;
  const casa = partita.in_casa ? ctx.societa.nome : partita.avversario;
  const ospite = partita.in_casa ? partita.avversario : ctx.societa.nome;

  return (
    <EditorDistinta
      attivitaId={id}
      puoModificare={ctx.puoGestire}
      intestazione={{
        societa: ctx.societa.nome,
        categoria,
        competizione,
        gara: `${casa} – ${ospite}`,
        data: att.data as string,
        ora: (att.ora as string | null) ?? null,
      }}
      giocatoriIniziali={giocatori}
      staff={staff}
    />
  );
}
