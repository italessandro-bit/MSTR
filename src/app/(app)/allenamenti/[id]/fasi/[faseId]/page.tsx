import Link from "next/link";
import { notFound } from "next/navigation";
import { AnteprimaEsercizio, SpazioFase } from "@/components/campo-metri";
import { COLORI_PARTI } from "@/lib/configurazioni";
import { EditorFase, type Ragazzo } from "@/components/editor-fase";
import { ModuloAzione } from "@/components/modulo-azione";
import { AreaTesto, Campo, Intestazione } from "@/components/ui";
import { caricaCategorie, catalogo, diAmbito } from "@/lib/categorie-lavoro";
import { IconaLavoro } from "@/components/icona-lavoro";
import { SceltaTipoFase } from "@/components/scelta-tipo-fase";
import { richiediSocieta } from "@/lib/contesto";
import { uno } from "@/lib/dati";
import { leggiRettangolo, leggiSeduta, misureCampo, orarioDopo, riassuntoEsercizio, riassuntoFase, riassuntoStazione, testoMister } from "@/lib/seduta";
import { leggiPreparatori, zoneOccupate } from "@/lib/preparatore";
import { salvaFase, togliFase } from "../../../../azioni";
import { nomiStaff } from "@/lib/preparatori-staff";
import { COLONNE_ESERCIZIO, leggiVoce, type RigaEsercizio } from "@/lib/libreria";
import { VediAllegati } from "@/components/vedi-allegati";

type Membro = {
  persona: { id: string; nome: string; cognome: string; profilo_giocatore: { ruolo: string | null } | { ruolo: string | null }[] | null } | null;
};

export default async function FaseAllenamento({ params }: PageProps<"/allenamenti/[id]/fasi/[faseId]">) {
  const { id, faseId } = await params;
  const ctx = await richiediSocieta();
  const [{ data: att }, { data: fase }, categorie] = await Promise.all([
    ctx.supabase
      .from("attivita")
      .select("id, data, ora, squadra_id, porzione, preparatore, campo (lunghezza_m, larghezza_m, formato_massimo, fondo, linee, aspetto, colore, confini, configurazione_campo (id, nome, uso, parti, ordine, archiviato_il))")
      .eq("id", id)
      .eq("tipo", "allenamento")
      .maybeSingle(),
    ctx.supabase
      .from("fase_allenamento")
      .select("id, titolo, categoria_id, durata_min, organizzazione, esercizi, note")
      .eq("id", faseId)
      .eq("attivita_id", id)
      .is("archiviato_il", null)
      .maybeSingle(),
    caricaCategorie(ctx),
  ]);
  if (!att || !fase) notFound();
  const giorno = att.data as string;
  const misure = misureCampo(uno(att.campo as unknown) as { lunghezza_m: number; larghezza_m: number; formato_massimo: number } | null);
  const porzione = leggiRettangolo(att.porzione, misure);

  // Minuto di inizio di questa fase e zone occupate dal preparatore in quel tempo
  const { data: tutte } = await ctx.supabase
    .from("fase_allenamento")
    .select("id, durata_min")
    .eq("attivita_id", id)
    .is("archiviato_il", null)
    .order("ordine");
  const elenco = tutte ?? [];
  const pos = elenco.findIndex((f) => f.id === faseId);
  const inizio = elenco.slice(0, Math.max(0, pos)).reduce((a, f) => a + (f.durata_min as number), 0);
  const occupate = zoneOccupate(leggiPreparatori(att.preparatore, misure), inizio, inizio + (fase.durata_min as number));
  const ora = String(att.ora ?? "").slice(0, 5) || null;

  // Ragazzi della rosa in quel giorno, meno gli assenti preavvisati
  const { data: membri } = await ctx.supabase
    .from("appartenenza")
    .select("persona (id, nome, cognome, profilo_giocatore (ruolo))")
    .eq("squadra_id", att.squadra_id as string)
    .eq("tipo", "giocatore")
    .is("archiviato_il", null)
    .lte("data_inizio", giorno)
    .or(`data_fine.is.null,data_fine.gte.${giorno}`);
  const persone = ((membri ?? []) as unknown as Membro[]).map((m) => m.persona).filter((p): p is NonNullable<Membro["persona"]> => Boolean(p));
  const { data: assenze } = persone.length
    ? await ctx.supabase
        .from("assenza")
        .select("persona_id")
        .in(
          "persona_id",
          persone.map((p) => p.id),
        )
        .is("archiviato_il", null)
        .lte("data_inizio", giorno)
        .gte("data_fine", giorno)
    : { data: [] };
  const assenti = new Set((assenze ?? []).map((a) => a.persona_id as string));
  const ragazzi: Ragazzo[] = [...new Map(persone.map((p) => [p.id, p])).values()]
    .filter((p) => !assenti.has(p.id))
    .sort((a, b) => a.cognome.localeCompare(b.cognome))
    .map((p) => ({
      id: p.id,
      nome: `${p.cognome} ${p.nome.charAt(0)}.`,
      portiere: uno(p.profilo_giocatore as unknown as { ruolo: string | null } | null)?.ruolo === "Portiere",
    }));

  const [staff, { data: righeLibreria }] = await Promise.all([
    ctx.puoGestire ? nomiStaff(ctx.supabase) : Promise.resolve([]),
    ctx.puoGestire
      ? ctx.supabase.from("esercizio").select(COLONNE_ESERCIZIO).is("archiviato_il", null).order("titolo")
      : Promise.resolve({ data: [] }),
  ]);
  const libreria = ((righeLibreria ?? []) as RigaEsercizio[]).map((r) => leggiVoce(r, categorie));
  const esercizi = leggiSeduta(fase.organizzazione, fase.esercizi, misure);
  const cat = catalogo(categorie);
  const tipo = categorie.find((c) => c.id === fase.categoria_id);
  const nomeFase = tipo?.nome ?? (fase.titolo as string);
  const nome = (id?: string) => categorie.find((c) => c.id === id)?.nome;

  return (
    <>
      <Intestazione titolo={nomeFase} sottotitolo={`Fase della seduta · ${fase.durata_min as number} min`} indietro={{ href: `/allenamenti/${id}`, testo: "Allenamento" }} />

      {ctx.puoGestire ? (
        <>
          <ModuloAzione azione={salvaFase.bind(null, faseId, id)} testoInvio="Salva fase">
            <SceltaTipoFase tipi={diAmbito(categorie, "fase", fase.categoria_id as string | null)} scelto={fase.categoria_id as string | null} />
            <div className="w-40">
              <Campo etichetta="Durata (min)" name="durata_min" type="number" min={1} max={240} required defaultValue={fase.durata_min as number} />
            </div>
            {occupate.length ? (
              <p className="rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-900">
                {ora ? `Dalle ${orarioDopo(ora, inizio)} alle ${orarioDopo(ora, inizio + (fase.durata_min as number))}` : "In questa fase"} i
                preparatori occupano le zone tratteggiate.
              </p>
            ) : null}
            <EditorFase
              durata={fase.durata_min as number}
              eserciziIniziali={esercizi}
              misure={misure}
              porzione={porzione}
              ragazzi={ragazzi}
              occupate={occupate}
              staff={staff.map((x) => x.nome)}
              libreria={libreria}
              societaId={ctx.societa.id}
              catalogo={cat}
            />
            <AreaTesto etichetta="Note per lo staff" name="note" defaultValue={(fase.note as string | null) ?? ""} />
          </ModuloAzione>
          <details className="mt-6 rounded-2xl border border-slate-200 bg-white">
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-red-700">Togli questa fase</summary>
            <div className="border-t border-slate-200 p-4">
              <ModuloAzione azione={togliFase.bind(null, faseId, id)} testoInvio="Togli" variante="pericolo">
                <p className="text-sm text-slate-600">La fase sparisce dalla seduta, con i suoi esercizi.</p>
              </ModuloAzione>
            </div>
          </details>
        </>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            {fase.durata_min as number} min · {riassuntoFase(esercizi)}
          </p>
          {esercizi.length > 1 || esercizi.some((e) => e.stazioni.length > 1) ? (
            <SpazioFase misure={misure} esercizi={esercizi} porzione={porzione} className="mx-auto w-full max-w-xs rounded-2xl" />
          ) : null}
          {esercizi.map((e, i) => (
            <div
              key={i}
              className="rounded-2xl border border-slate-200 bg-white p-3"
              style={esercizi.length > 1 ? { borderLeft: `5px solid ${COLORI_PARTI[i % COLORI_PARTI.length]}` } : undefined}
            >
              <p className="font-bold">
                {esercizi.length > 1 ? `${i + 1} · ` : ""}
                {e.titolo || "Esercizio"}
              </p>
              <p className="mb-2 text-xs text-slate-600">
                {nome(e.tipologia) ? `${nome(e.tipologia)} · ` : ""}
                {riassuntoEsercizio(e)}
                {e.mister.length ? ` · 👤 ${testoMister(e)}` : ""}
              </p>
              <div className="space-y-3">
                {e.stazioni.map((st, k) => (
                  <div key={k}>
                    {e.stazioni.length > 1 ? (
                      <p className="mb-1 text-sm font-semibold">
                        Stazione {esercizi.length > 1 ? `${i + 1}.` : ""}
                        {k + 1}
                        {st.titolo ? ` · ${st.titolo}` : ""}
                        <span className="font-normal text-slate-500"> · {riassuntoStazione(st)}</span>
                      </p>
                    ) : null}
                    <AnteprimaEsercizio misure={st.campo} area={st.area} elementi={st.elementi} className="mx-auto w-full max-w-sm rounded-xl" />
                  </div>
                ))}
              </div>
              {e.aspetti.length ? (
                <p className="mt-2 flex flex-wrap gap-1">
                  {e.aspetti.map((a) => {
                    const v = categorie.find((c) => c.id === a);
                    return v ? (
                      <span key={a} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                        <IconaLavoro icona={v.icona} className="h-3.5 w-3.5" />
                        {v.nome}
                      </span>
                    ) : null;
                  })}
                </p>
              ) : null}
              {e.descrizione ? <p className="mt-2 whitespace-pre-wrap text-sm">{e.descrizione}</p> : null}
              <VediAllegati link={e.link ?? []} immagini={e.immagini ?? []} />
            </div>
          ))}
          <Link href={`/allenamenti/${id}`} className="block text-center text-sm font-semibold text-emerald-700">
            Torna all&apos;allenamento
          </Link>
        </div>
      )}
    </>
  );
}
