import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Bordocampo,
  type Convocato,
  type MembroStaff,
  type Preferito,
} from "@/components/bordocampo/bordocampo";
import { leggiConfigurazione } from "@/lib/configurazioni";
import { caricaCampi } from "@/lib/luoghi";
import { misureCampo, misureDefault, type Misure } from "@/lib/seduta";
import { richiediSocieta } from "@/lib/contesto";
import type { Evento } from "@/lib/bordocampo/stato";
import { uno } from "@/lib/dati";
import { caricaSchedaAvversario } from "@/lib/avversari";
import { moduliPer } from "@/lib/bordocampo/moduli";

export const metadata = { title: "Bordocampo · MSTR" };

export default async function PaginaBordocampo({
  params,
}: PageProps<"/bordocampo/[id]">) {
  const { id } = await params;
  const ctx = await richiediSocieta();

  const { data: att } = await ctx.supabase
    .from("attivita")
    .select(
      "id, data, campo_id, configurazione_id, parte, squadra (id, nome, squadra_stagione (stagione_id, livello, categoria (nome))), partita (avversario, in_casa, giocatori_per_parte, numero_tempi, durata_tempo_min, rientri_ammessi, max_sostituzioni, maglia_noi, maglia_loro, competizione (nome, tipo))",
    )
    .eq("id", id)
    .eq("tipo", "partita")
    .is("archiviato_il", null)
    .maybeSingle();
  if (!att) notFound();

  const [
    { data: partecipazioni },
    { data: eventi },
    campi,
    { data: righeStaff },
  ] = await Promise.all([
    ctx.supabase
      .from("partecipazione")
      .select(
        "numero_maglia, titolare, persona (id, nome, cognome, profilo_giocatore (ruolo, posizioni))",
      )
      .eq("attivita_id", id)
      .eq("convocato", true),
    ctx.supabase
      .from("evento_partita")
      .select(
        "id, tipo, tempo, minuto, istante, persona_id, persona2_id, dettagli, annullato",
      )
      .eq("attivita_id", id)
      .order("istante"),
    caricaCampi(ctx.supabase),
    ctx.supabase
      .from("appartenenza")
      .select("persona (id, nome, cognome), ruolo_staff (nome, ordine)")
      .eq("squadra_id", (att.squadra as unknown as { id: string }).id)
      .eq("tipo", "staff")
      .is("archiviato_il", null)
      .lte("data_inizio", att.data as string)
      .or(`data_fine.is.null,data_fine.gte.${att.data as string}`),
  ]);

  type Riga = {
    numero_maglia: number | null;
    titolare: boolean;
    persona: {
      id: string;
      nome: string;
      cognome: string;
      profilo_giocatore: { ruolo: string | null; posizioni: string[] } | null;
    };
  };
  const convocati: Convocato[] = ((partecipazioni ?? []) as unknown as Riga[])
    .sort((a, b) => Number(b.titolare) - Number(a.titolare))
    .map((r) => {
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
    maglia_noi: string | null;
    maglia_loro: string | null;
    competizione: { nome: string; tipo: string } | null;
  };

  // Campo della partita: la parte della configurazione scelta, altrimenti il
  // campo intero; senza campo, le misure tipiche del formato
  const campo = campi.find((c) => c.id === att.campo_id) ?? null;
  let misure: Misure = misureDefault(partita.giocatori_per_parte);
  if (campo) {
    const m = misureCampo(campo);
    const confRiga =
      campo.configurazione_campo?.find((x) => x.id === att.configurazione_id) ??
      null;
    const parte =
      confRiga && att.parte !== null
        ? (leggiConfigurazione(confRiga, m).parti[att.parte as number] ?? null)
        : null;
    misure = parte
      ? {
          lunghezza: Math.max(parte.area.w, parte.area.h),
          larghezza: Math.min(parte.area.w, parte.area.h),
          formato: parte.formato ?? partita.giocatori_per_parte,
          fondo: m.fondo,
          aspetto: m.aspetto,
          colore: m.colore,
        }
      : { ...m, confini: null, zone: undefined, configurazioni: undefined };
  }
  if (!misure.formato)
    misure = { ...misure, formato: partita.giocatori_per_parte };

  type RigaStaff = {
    persona: { id: string; nome: string; cognome: string } | null;
    ruolo_staff: { nome: string; ordine: number } | null;
  };
  const visti = new Set<string>();
  const staff: MembroStaff[] = ((righeStaff ?? []) as unknown as RigaStaff[])
    .filter(
      (r) => r.persona && !visti.has(r.persona.id) && visti.add(r.persona.id),
    )
    .sort(
      (a, b) =>
        (uno(a.ruolo_staff)?.ordine ?? 99) - (uno(b.ruolo_staff)?.ordine ?? 99),
    )
    .map((r) => ({
      id: r.persona!.id,
      nome: r.persona!.nome,
      cognome: r.persona!.cognome,
      ruolo: uno(r.ruolo_staff)?.nome ?? null,
    }));

  const squadra = att.squadra as unknown as {
    id: string;
    nome: string;
    squadra_stagione: {
      stagione_id: string;
      livello: string | null;
      categoria: { nome: string } | null;
    }[];
  };
  const config = squadra.squadra_stagione?.find(
    (c) => c.stagione_id === ctx.stagione.id,
  );
  const TIPI: Record<string, string> = {
    campionato: "Campionato",
    torneo: "Torneo",
    coppa: "Coppa",
    amichevole: "Amichevole",
  };
  // Il modulo dell'avversario parte da quello scritto nel piano gara
  const scheda = await caricaSchedaAvversario(ctx.supabase, squadra.id, partita.avversario);
  const moduloPianoGara = moduliPer(partita.giocatori_per_parte).some((m) => m.nome === scheda.modulo) ? scheda.modulo : null;

  const { data: preferiti } = await ctx.supabase
    .from("modulo_preferito")
    .select("id, nome, posti")
    .eq("squadra_id", squadra.id)
    .eq("giocatori_per_parte", partita.giocatori_per_parte)
    .is("archiviato_il", null)
    .order("ordine")
    .order("creato_il");
  const competizione = uno(partita.competizione as unknown) as {
    nome: string;
    tipo: string;
  } | null;
  const categoria = config?.categoria?.nome ?? squadra.nome;
  const tipo = competizione
    ? (TIPI[competizione.tipo] ?? competizione.tipo)
    : "Amichevole";
  // il nome della competizione si aggiunge solo se dice qualcosa in più
  const nomeComp =
    competizione &&
    ![categoria, tipo].some(
      (v) => v.toLowerCase() === competizione.nome.toLowerCase(),
    )
      ? competizione.nome
      : null;
  const contesto = [categoria, tipo, nomeComp].filter(Boolean).join(" · ");

  if (convocati.length === 0) {
    return (
      <main className="mx-auto max-w-md px-4 py-10 text-center">
        <p className="text-lg font-bold">Nessun convocato</p>
        <p className="mt-2 text-sm text-slate-600">
          Prima di aprire il Bordocampo, indica i convocati della partita.
        </p>
        <Link
          href={`/partite/${id}`}
          className="mt-4 inline-block font-semibold text-emerald-700"
        >
          ← Torna alla partita
        </Link>
      </main>
    );
  }

  return (
    <Bordocampo
      attivitaId={id}
      societaId={ctx.societa.id}
      moduloPianoGara={moduloPianoGara}
      societa={ctx.societa.nome}
      squadraId={squadra.id}
      preferiti={(preferiti ?? []) as unknown as Preferito[]}
      contesto={contesto}
      partita={partita}
      convocati={convocati}
      staff={staff}
      misure={misure}
      maglieIniziali={{
        noi: partita.maglia_noi ?? "#2563eb",
        loro: partita.maglia_loro ?? "#dc2626",
      }}
      eventiIniziali={(eventi ?? []) as unknown as Evento[]}
      puoModificare={ctx.puoGestire}
    />
  );
}
