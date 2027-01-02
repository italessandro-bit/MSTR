import Link from "next/link";
import { notFound } from "next/navigation";
import { CampiPartita } from "@/components/campi-partita";
import { caricaCampi, nomeCampo } from "@/lib/luoghi";
import { misureCampo } from "@/lib/seduta";
import { leggiConfigurazione } from "@/lib/configurazioni";
import { ModuloAzione } from "@/components/modulo-azione";
import { Etichetta, Intestazione } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { data as formattaData } from "@/lib/formato";
import { uno } from "@/lib/dati";
import { caricaCompetizioniSquadra } from "@/lib/competizioni";
import { titoloPartita } from "@/components/partita-ui";
import { aggiornaPartita, annullaPartita, eliminaPartita } from "../../azioni";

const NOMI_TIPO: Record<string, string> = {
  campionato: "Campionato",
  torneo: "Torneo",
  coppa: "Coppa",
  amichevole: "Amichevole",
};

export default async function SchedaPartita({ params }: PageProps<"/partite/[id]">) {
  const { id } = await params;
  const ctx = await richiediSocieta();

  const { data: att } = await ctx.supabase
    .from("attivita")
    .select(
      "id, data, ora, luogo, stato, campo_id, configurazione_id, parte, squadra (id, nome), partita (avversario, in_casa, giocatori_per_parte, numero_tempi, durata_tempo_min, rientri_ammessi, max_sostituzioni, competizione_id, competizione (nome, tipo))",
    )
    .eq("id", id)
    .eq("tipo", "partita")
    .is("archiviato_il", null)
    .maybeSingle();
  if (!att) notFound();

  type Partita = {
    avversario: string;
    in_casa: boolean;
    giocatori_per_parte: number;
    numero_tempi: number;
    durata_tempo_min: number;
    rientri_ammessi: boolean;
    max_sostituzioni: number | null;
    competizione_id: string | null;
    competizione: { nome: string; tipo: string } | null;
  };
  const partita = uno(att.partita as unknown) as Partita;
  if (!partita) notFound();
  const squadra = att.squadra as unknown as { id: string; nome: string };
  const [competizioni, campi] = await Promise.all([
    ctx.puoGestire ? caricaCompetizioniSquadra(ctx.supabase, squadra.id, ctx.stagione.id, att.data as string) : Promise.resolve([]),
    caricaCampi(ctx.supabase),
  ]);
  // Dove si gioca: campo, configurazione e parte
  const campo = campi.find((c) => c.id === att.campo_id) ?? null;
  const misure = misureCampo(campo);
  const confRiga = campo?.configurazione_campo?.find((x) => x.id === att.configurazione_id) ?? null;
  const conf = confRiga ? leggiConfigurazione(confRiga, misure) : null;
  const parte = conf && att.parte !== null ? (conf.parti[att.parte as number] ?? null) : null;
  const dove = campo ? `${nomeCampo(campo)}${parte ? ` · ${parte.nome}` : ""}` : (att.luogo as string | null);

  const { count } = await ctx.supabase
    .from("partecipazione")
    .select("id", { count: "exact", head: true })
    .eq("attivita_id", id)
    .eq("convocato", true);
  const convocati = count ?? 0;

  const annullata = att.stato === "annullata";
  const titolo = titoloPartita(ctx.societa.nome, partita.avversario, partita.in_casa);
  const sottotitolo = [
    formattaData(att.data) + (att.ora ? ` · ore ${String(att.ora).slice(0, 5)}` : ""),
    partita.competizione ? partita.competizione.nome : NOMI_TIPO.amichevole,
    dove,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <Intestazione
        titolo={titolo}
        sottotitolo={sottotitolo}
        indietro={{ href: `/squadre/${squadra.id}/partite`, testo: "Partite" }}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {annullata ? <Etichetta tono="ambra">Annullata</Etichetta> : null}
        <Etichetta>{partita.in_casa ? "In casa" : "In trasferta"}</Etichetta>
        <Etichetta>{partita.giocatori_per_parte} contro {partita.giocatori_per_parte}</Etichetta>
        <Etichetta>
          {partita.numero_tempi} {partita.numero_tempi === 1 ? "tempo" : "tempi"} da {partita.durata_tempo_min}&apos;
        </Etichetta>
        <Etichetta>{partita.rientri_ammessi ? "Rientri ammessi" : "Senza rientri"}</Etichetta>
        {partita.max_sostituzioni !== null ? <Etichetta>Max {partita.max_sostituzioni} cambi</Etichetta> : null}
      </div>

      {/* Le aree della partita */}
      <div className="mb-5 grid grid-cols-2 gap-3">
        <Link
          href={`/bordocampo/${id}`}
          className="col-span-2 flex items-center gap-4 rounded-2xl bg-slate-900 p-4 text-white shadow-sm active:scale-[0.99]"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-900">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M12 4v16M3 12h3M18 12h3" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block text-lg font-bold">Bordocampo</span>
            <span className="block text-sm text-slate-300">
              {att.stato === "conclusa"
                ? "Partita conclusa: vedi il riepilogo"
                : att.stato === "in_corso"
                  ? "Partita in corso: torna in campo"
                  : "Formazione, eventi e minuti in diretta"}
            </span>
          </span>
        </Link>
        <Link
          href={`/partite/${id}/convocazioni`}
          className="flex flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm active:scale-[0.99]"
        >
          <span className="text-base font-bold">Convocazioni</span>
          <span className="text-sm text-slate-600">
            {convocati > 0 ? `${convocati} convocati` : "Nessun convocato"}
          </span>
        </Link>
        <Link
          href={`/partite/${id}/piano-gara`}
          className="flex flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm active:scale-[0.99]"
        >
          <span className="text-base font-bold">Piano gara</span>
          <span className="text-sm text-slate-500">Avversario e come giochiamo</span>
        </Link>
        <Link
          href={`/distinta/${id}`}
          className="col-span-2 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm active:scale-[0.99]"
        >
          <span>
            <span className="block text-base font-bold">Distinta di gara</span>
            <span className="block text-sm text-slate-600">Titolari, riserve, numeri e staff: da stampare</span>
          </span>
          <span className="text-emerald-700">→</span>
        </Link>
      </div>

      {ctx.puoGestire ? (
        <details className="mb-4 rounded-2xl border border-slate-200 bg-white">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-slate-700">
            Modifica dati della partita
          </summary>
          <div className="space-y-4 border-t border-slate-200 p-4">
            <ModuloAzione azione={aggiornaPartita.bind(null, id)} testoInvio="Salva modifiche">
              <CampiPartita
                valori={{
                  ...partita,
                  data: att.data,
                  ora: att.ora,
                  luogo: att.luogo,
                  campo_id: att.campo_id as string | null,
                  configurazione_id: att.configurazione_id as string | null,
                  parte: att.parte as number | null,
                }}
                competizioni={competizioni}
                campi={campi}
              />
            </ModuloAzione>
            <ModuloAzione
              azione={annullaPartita.bind(null, id)}
              testoInvio={annullata ? "Ripristina la partita" : "Segna come annullata"}
              variante={annullata ? "secondario" : "pericolo"}
            >
              <input type="hidden" name="annulla" value={annullata ? "no" : "si"} />
            </ModuloAzione>
          </div>
        </details>
      ) : null}

      {ctx.puoGestire ? (
        <details className="mb-4 rounded-2xl border border-red-200 bg-white">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-red-700">
            Elimina la partita
          </summary>
          <div className="border-t border-red-100 p-4">
            <ModuloAzione azione={eliminaPartita.bind(null, id)} testoInvio="Elimina definitivamente dal calendario" variante="pericolo">
              <p className="text-sm text-slate-600">
                La partita sparisce dal calendario e dagli elenchi, insieme a convocazioni ed eventi del Bordocampo.
                Usalo per partite inserite per errore; per una partita rinviata o non disputata usa invece
                &quot;Segna come annullata&quot;.
              </p>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" name="conferma" required className="h-5 w-5 accent-red-600" />
                Sì, voglio eliminare questa partita
              </label>
            </ModuloAzione>
          </div>
        </details>
      ) : null}
    </>
  );
}
