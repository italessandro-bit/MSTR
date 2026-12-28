import Link from "next/link";
import { notFound } from "next/navigation";
import { Bordocampo, type Convocato, type Preferito } from "@/components/bordocampo/bordocampo";
import { richiediSocieta } from "@/lib/contesto";
import type { Evento } from "@/lib/bordocampo/stato";
import { uno } from "@/lib/dati";

export const metadata = { title: "Bordocampo · MSTR" };

export default async function PaginaBordocampo({ params }: PageProps<"/bordocampo/[id]">) {
  const { id } = await params;
  const ctx = await richiediSocieta();

  const { data: att } = await ctx.supabase
    .from("attivita")
    .select(
      "id, data, squadra (id, nome, squadra_stagione (stagione_id, livello, categoria (nome))), partita (avversario, in_casa, giocatori_per_parte, numero_tempi, durata_tempo_min, rientri_ammessi, max_sostituzioni, competizione (nome, tipo))",
    )
    .eq("id", id)
    .eq("tipo", "partita")
    .is("archiviato_il", null)
    .maybeSingle();
  if (!att) notFound();

  const [{ data: partecipazioni }, { data: eventi }] = await Promise.all([
    ctx.supabase
      .from("partecipazione")
      .select("numero_maglia, persona (id, nome, cognome, profilo_giocatore (ruolo, posizioni))")
      .eq("attivita_id", id)
      .eq("convocato", true),
    ctx.supabase
      .from("evento_partita")
      .select("id, tipo, tempo, minuto, istante, persona_id, persona2_id, dettagli, annullato")
      .eq("attivita_id", id)
      .order("istante"),
  ]);

  type Riga = {
    numero_maglia: number | null;
    persona: {
      id: string;
      nome: string;
      cognome: string;
      profilo_giocatore: { ruolo: string | null; posizioni: string[] } | null;
    };
  };
  const convocati: Convocato[] = ((partecipazioni ?? []) as unknown as Riga[]).map((r) => {
    const profilo = uno(r.persona.profilo_giocatore);
    return {
      id: r.persona.id,
      nome: r.persona.nome,
      cognome: r.persona.cognome,
      numero: r.numero_maglia,
      ruolo: profilo?.ruolo ?? null,
      posizioni: profilo?.posizioni ?? [],
    };
  });

  const partita = uno(att.partita as unknown) as {
    avversario: string;
    in_casa: boolean;
    giocatori_per_parte: number;
    numero_tempi: number;
    durata_tempo_min: number;
    rientri_ammessi: boolean;
    max_sostituzioni: number | null;
    competizione: { nome: string; tipo: string } | null;
  };
  const squadra = att.squadra as unknown as {
    id: string;
    nome: string;
    squadra_stagione: { stagione_id: string; livello: string | null; categoria: { nome: string } | null }[];
  };
  const config = squadra.squadra_stagione?.find((c) => c.stagione_id === ctx.stagione.id);
  const TIPI: Record<string, string> = {
    campionato: "Campionato",
    torneo: "Torneo",
    coppa: "Coppa",
    amichevole: "Amichevole",
  };
  const { data: preferiti } = await ctx.supabase
    .from("modulo_preferito")
    .select("id, nome, posti")
    .eq("squadra_id", squadra.id)
    .eq("giocatori_per_parte", partita.giocatori_per_parte)
    .is("archiviato_il", null)
    .order("ordine")
    .order("creato_il");
  const competizione = uno(partita.competizione as unknown) as { nome: string; tipo: string } | null;
  const categoria = config?.categoria?.nome ?? squadra.nome;
  const tipo = competizione ? (TIPI[competizione.tipo] ?? competizione.tipo) : "Amichevole";
  // il nome della competizione si aggiunge solo se dice qualcosa in più
  const nomeComp =
    competizione && ![categoria, tipo].some((v) => v.toLowerCase() === competizione.nome.toLowerCase())
      ? competizione.nome
      : null;
  const contesto = [categoria, tipo, nomeComp].filter(Boolean).join(" · ");

  if (convocati.length === 0) {
    return (
      <main className="mx-auto max-w-md px-4 py-10 text-center">
        <p className="text-lg font-bold">Nessun convocato</p>
        <p className="mt-2 text-sm text-slate-600">Prima di aprire il Bordocampo, indica i convocati della partita.</p>
        <Link href={`/partite/${id}`} className="mt-4 inline-block font-semibold text-emerald-700">
          ← Torna alla partita
        </Link>
      </main>
    );
  }

  return (
    <Bordocampo
      attivitaId={id}
      societaId={ctx.societa.id}
      societa={ctx.societa.nome}
      squadraId={squadra.id}
      preferiti={(preferiti ?? []) as unknown as Preferito[]}
      contesto={contesto}
      partita={partita}
      convocati={convocati}
      eventiIniziali={(eventi ?? []) as unknown as Evento[]}
      puoModificare={ctx.puoGestire}
    />
  );
}
