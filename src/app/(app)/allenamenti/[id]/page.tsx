import Link from "next/link";
import { StatoPreparatore } from "@/components/preparatore-stato";
import { nomiStaff, staffPreparatori } from "@/lib/preparatori-staff";
import { notFound } from "next/navigation";
import { CampoEPorzione, Orario } from "@/components/campi-allenamento";
import { ModuloAzione } from "@/components/modulo-azione";
import { AreaTesto, Campo, Etichetta, Intestazione, Scheda, Vuoto } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { caricaCampi, nomeCampo } from "@/lib/luoghi";
import { lunediDi } from "@/lib/assenze";
import { AnteprimaEsercizio, SpazioFase, MappaOccupazioni } from "@/components/campo-metri";
import { EditorPreparatoriAllenamento } from "@/components/editor-preparatore";
import { haZone, leggiPreparatori, nelPeriodo, testoDove, siSovrappongono, testoTempo, TIPI_PREPARATORE, zoneOccupate } from "@/lib/preparatore";
import { ModuloCompatto } from "@/components/modulo-azione";
import { caricaCategorie, diAmbito } from "@/lib/categorie-lavoro";
import { SceltaTipoFase } from "@/components/scelta-tipo-fase";
import { IconaLavoro } from "@/components/icona-lavoro";
import { COLORI_PARTI } from "@/lib/configurazioni";
import {
  type Esercizio,
  leggiRettangolo,
  minutiTra,
  misuraTesto,
  misureCampo,
  orarioDopo,
  riassuntoEsercizio,
  riassuntoFase,
  testoMister,
  leggiSeduta,
  areaEsercizio,
  nomeParte,
} from "@/lib/seduta";
import {
  aggiornaAllenamento,
  aggiungiFase,
  annullaAttivita,
  duplicaFase,
  preparatoriComeDaProgramma,
  ripristinaDaProgramma,
  salvaPreparatori,
  spostaSuFase,
} from "../../azioni";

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
  const [{ data: att }, campi, { data: fasi }, categorie] = await Promise.all([
    ctx.supabase
      .from("attivita")
      .select(
        "id, data, data_programma, personalizzato, ora, ora_fine, stato, note, programma_id, campo_id, porzione, configurazione_id, parte, preparatore, squadra (id, nome), campo (nome, lunghezza_m, larghezza_m, formato_massimo, fondo, linee, aspetto, colore, confini, luogo (nome), configurazione_campo (id, nome, uso, parti, ordine, archiviato_il))",
      )
      .eq("id", id)
      .eq("tipo", "allenamento")
      .maybeSingle(),
    caricaCampi(ctx.supabase),
    ctx.supabase
      .from("fase_allenamento")
      .select("id, titolo, categoria_id, durata_min, organizzazione, esercizi")
      .eq("attivita_id", id)
      .is("archiviato_il", null)
      .order("ordine"),
    caricaCategorie(ctx),
  ]);
  if (!att) notFound();
  const squadra = att.squadra as unknown as { id: string; nome: string };
  const campo = att.campo as unknown as {
    nome: string;
    lunghezza_m: number | null;
    larghezza_m: number | null;
    formato_massimo: number | null;
    luogo: { nome: string } | null;
  } | null;
  const annullato = att.stato === "annullata";
  const misure = misureCampo(campo);
  const porzione = leggiRettangolo(att.porzione, misure);
  const disponibili = minutiTra(att.ora as string | null, att.ora_fine as string | null);
  const elenco = (fasi ?? []).map((f) => ({
    id: f.id as string,
    titolo: (categorie.find((c) => c.id === f.categoria_id)?.nome ?? f.titolo) as string,
    durata: f.durata_min as number,
    categoria: categorie.find((c) => c.id === f.categoria_id) ?? null,
    esercizi: leggiSeduta(f.organizzazione, f.esercizi, misure),
  }));
  const totale = elenco.reduce((a, f) => a + f.durata, 0);
  const ora = String(att.ora ?? "").slice(0, 5) || null;
  const fine = String(att.ora_fine ?? "").slice(0, 5) || null;
  const preparatori = leggiPreparatori(att.preparatore, misure);
  const [staff, sostituti] = await Promise.all([
    staffPreparatori(ctx.supabase, squadra.id, att.data as string),
    ctx.puoGestire ? nomiStaff(ctx.supabase) : Promise.resolve([]),
  ]);
  const presenti = TIPI_PREPARATORE.filter((t) => haZone(t.id, preparatori[t.id]));
  // Per ogni fase: un preparatore occupa parte della zona in cui lavoriamo?
  const conflitti = (inizio: number, durata: number, esercizi: Esercizio[]) => {
    const nelTempo = presenti.flatMap((t) => preparatori[t.id].zone.filter((z) => nelPeriodo(z, inizio, inizio + durata)));
    const aree = esercizi.flatMap((e) => e.stazioni).map((st) => st.area ?? porzione ?? { x: 0, y: 0, w: misure.larghezza, h: misure.lunghezza });
    return {
      sovrapposti: nelTempo.filter((o) => o.area && aree.some((a) => siSovrappongono(a, o.area!))).length,
      inCampo: presenti.length > 0,
    };
  };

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
        <p className="mt-1 text-sm text-slate-600">
          {nomeCampo(campo)}
          {porzione ? ` · ${nomeParte(misure, att.configurazione_id as string | null, att.parte as number | null) ?? misuraTesto(porzione)}` : ""}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {annullato ? <Etichetta tono="ambra">Annullato</Etichetta> : null}
          <Etichetta>{att.programma_id ? "Da programma ricorrente" : "Allenamento singolo"}</Etichetta>
          {att.personalizzato ? <Etichetta tono="ambra">Modificato rispetto al programma</Etichetta> : null}
        </div>
        {att.note ? <p className="mt-2 text-sm text-slate-700">{att.note}</p> : null}
      </Scheda>

      <Link
        href={`/squadre/${squadra.id}/presenze?dal=${lunediDi(att.data as string)}`}
        className="mb-5 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm active:scale-[0.99]"
      >
        <span className="font-bold">Presenze</span>
        <span className="text-sm text-slate-500">Assenze preavvisate ›</span>
      </Link>

      {/* Campo: la nostra parte e i preparatori */}
      <section className="mb-5 rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-start gap-3 p-3">
          <MappaOccupazioni
            misure={misure}
            porzione={porzione}
            zone={zoneOccupate(preparatori)}
            className="w-28 shrink-0 rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Campo</p>
            <p className="mb-2 text-xs text-slate-600">
              {porzione ? (
                <>
                  <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm border-2 border-yellow-300 align-middle" />
                  Nostra parte: {nomeParte(misure, att.configurazione_id as string | null, att.parte as number | null) ?? ""} {misuraTesto(porzione)}
                </>
              ) : (
                "Usiamo tutto il campo"
              )}
              {" · "}
              {misuraTesto({ x: 0, y: 0, w: misure.larghezza, h: misure.lunghezza })}
            </p>
            <ul className="space-y-1.5 text-xs text-slate-600">
              {TIPI_PREPARATORE.filter((t) => preparatori[t.id].presenza === "si").map((t) => {
                const p = preparatori[t.id];
                return (
                  <li key={t.id}>
                    <StatoPreparatore tipo={t.id} p={p} persone={staff[t.id]} />
                    {testoDove(t.id, p) ? <span className="block pl-6">{testoDove(t.id, p)}</span> : null}
                    {haZone(t.id, p)
                      ? p.zone.length
                        ? p.zone.map((z, i) => (
                            <span key={i} className="block pl-6">
                              {p.zone.length > 1 ? `${i + 1}. ` : ""}
                              {z.area ? misuraTesto(z.area) : "zona da definire"} · {testoTempo(z, ora, orarioDopo)}
                            </span>
                          ))
                        : <span className="block pl-6">zona da definire</span>
                      : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        {ctx.puoGestire && ora && fine ? (
          <details className="border-t border-slate-100">
            <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-semibold text-emerald-700">Modifica preparatori</summary>
            <div className="space-y-3 px-3 pb-3">
              <ModuloAzione azione={salvaPreparatori.bind(null, id)} testoInvio="Salva preparatori">
                <EditorPreparatoriAllenamento
                  misure={misure}
                  porzione={porzione}
                  ora={ora}
                  fine={fine}
                  iniziale={preparatori}
                  staff={staff}
                  sostituti={sostituti.map((x) => x.nome)}
                />
              </ModuloAzione>
              {att.programma_id && preparatori.manuale ? (
                <ModuloAzione azione={preparatoriComeDaProgramma.bind(null, id)} testoInvio="Come da settimana tipo" variante="secondario">
                  <p className="text-xs text-slate-500">
                    Deciso a mano per questo allenamento: le modifiche della settimana tipo non lo cambiano.
                  </p>
                </ModuloAzione>
              ) : null}
            </div>
          </details>
        ) : null}
      </section>

      {/* Seduta */}
      <section className="mb-5">
        <div className="mb-2 flex items-end justify-between gap-2">
          <h2 className="text-lg font-bold">Seduta</h2>
          <p className={`text-sm ${disponibili !== null && totale > disponibili ? "font-bold text-amber-700" : "text-slate-600"}`}>
            {totale} min{disponibili !== null ? ` su ${disponibili}` : ""}
          </p>
        </div>
        {elenco.length ? (
          <div className="mb-3 flex h-8 overflow-hidden rounded-xl bg-slate-200">
            {elenco.map((f, i) => (
              <span
                key={f.id}
                title={`${f.titolo} · ${f.durata} min`}
                style={{ width: `${(f.durata / Math.max(totale, disponibili ?? 0)) * 100}%` }}
                className={`flex items-center justify-center overflow-hidden border-r border-white text-white last:border-0 ${i % 2 ? "bg-slate-600" : "bg-slate-800"}`}
              >
                <IconaLavoro icona={f.categoria?.icona} className="h-4 w-4 shrink-0" />
              </span>
            ))}
          </div>
        ) : null}

        {elenco.length === 0 ? (
          <Vuoto>Nessuna fase. Aggiungi la prima: attivazione, tecnica, possesso…</Vuoto>
        ) : (
          <ol className="space-y-2">
            {elenco.map((f, i) => {
              const inizio = elenco.slice(0, i).reduce((a, x) => a + x.durata, 0);
              return (
                <li key={f.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <Link href={`/allenamenti/${id}/fasi/${f.id}`} className="flex gap-3 p-3 active:bg-slate-50">
                    <SpazioFase misure={misure} esercizi={f.esercizi} porzione={porzione} className="w-20 shrink-0 self-start rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-500">
                        {ora ? `${orarioDopo(ora, inizio)}–${orarioDopo(ora, inizio + f.durata)} · ` : ""}
                        {f.durata} min
                      </p>
                      <p className="flex items-center gap-1.5 truncate font-bold">
                        <IconaLavoro icona={f.categoria?.icona} className="h-4 w-4 shrink-0 text-slate-700" />
                        {f.titolo}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-slate-600">{riassuntoFase(f.esercizi)}</span>
                        {(() => {
                          const c = conflitti(inizio, f.durata, f.esercizi);
                          return c.sovrapposti ? (
                            <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-800">⚠ Preparatori nella zona</span>
                          ) : c.inCampo ? (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Preparatori in campo</span>
                          ) : null;
                        })()}
                      </div>
                      {f.esercizi.length > 1 || f.esercizi.some((e) => e.titolo || e.mister.length || e.stazioni.length > 1) ? (
                        <ul className="mt-1.5 space-y-0.5 text-xs">
                          {f.esercizi.map((e, k) => (
                            <li key={k} className="flex items-center gap-1.5">
                              {f.esercizi.length > 1 ? (
                                <span
                                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-black text-white"
                                  style={{ backgroundColor: COLORI_PARTI[k % COLORI_PARTI.length] }}
                                >
                                  {k + 1}
                                </span>
                              ) : null}
                              <span className="min-w-0 truncate">
                                <b>{e.titolo || categorie.find((c) => c.id === e.tipologia)?.nome || "Esercizio"}</b>
                                {e.titolo && e.tipologia ? <span className="text-slate-500"> · {categorie.find((c) => c.id === e.tipologia)?.nome}</span> : null}
                                <span className="text-slate-500">
                                  {" "}
                                  · {riassuntoEsercizio(e)}
                                  {areaEsercizio(e) ? ` · ${misuraTesto(areaEsercizio(e)!)}` : ""}
                                </span>
                                {e.mister.length ? <span className="text-slate-600"> · 👤 {testoMister(e)}</span> : null}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </Link>
                  {ctx.puoGestire ? (
                    <div className="flex justify-end gap-1.5 border-t border-slate-100 px-3 py-1.5">
                      {i > 0 ? <ModuloCompatto azione={spostaSuFase.bind(null, f.id)} testoInvio="↑ Su" /> : null}
                      <ModuloCompatto azione={duplicaFase.bind(null, f.id)} testoInvio="Duplica" />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}

        {ctx.puoGestire ? (
          <details className="mt-3 rounded-2xl border border-slate-200 bg-white" open={elenco.length === 0}>
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-bold text-emerald-700">+ Aggiungi fase</summary>
            <div className="border-t border-slate-200 p-4">
              <ModuloAzione azione={aggiungiFase.bind(null, id)} testoInvio="Aggiungi e disegna">
                {(() => {
                  const tipi = diAmbito(categorie, "fase");
                  // proposta: la prima fase è l'attivazione, poi la fase centrale
                  const proposta = tipi[elenco.length === 0 ? 0 : Math.min(1, tipi.length - 1)]?.id;
                  return <SceltaTipoFase tipi={tipi} scelto={proposta} />;
                })()}
                <div className="w-40">
                  <Campo etichetta="Durata (min)" name="durata_min" type="number" min={1} max={240} defaultValue={15} required />
                </div>
                <Link href="/societa/lavori" className="block text-xs font-semibold text-emerald-700">
                  Personalizza tipi di fase, tipologie di esercizio e aspetti
                </Link>
              </ModuloAzione>
            </div>
          </details>
        ) : null}

        {!ctx.puoGestire && porzione ? (
          <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-3">
            <p className="mb-2 text-sm font-semibold text-slate-700">Parte di campo · {misuraTesto(porzione)}</p>
            <AnteprimaEsercizio misure={misure} area={porzione} elementi={[]} className="mx-auto w-full max-w-xs rounded-2xl" />
          </div>
        ) : null}
      </section>

      <details className="mb-3 rounded-2xl border border-slate-200 bg-white">
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-slate-700">
          Modifica, sposta o scegli la parte di campo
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
                {att.programma_id
                  ? "Le modifiche valgono solo per questo allenamento: resta parte del programma, ma con le sue caratteristiche, e le modifiche future del programma non lo cambiano."
                  : "Cambia data, orario, campo o parte di campo di questo allenamento."}
              </p>
              <Campo etichetta="Data" name="data" type="date" required defaultValue={att.data as string} />
              <Orario ora={att.ora as string | null} oraFine={att.ora_fine as string | null} />
              <CampoEPorzione
                campi={campi}
                valore={att.campo_id as string | null}
                porzione={porzione}
                configurazione={att.configurazione_id as string | null}
                parte={att.parte as number | null}
              />
              <AreaTesto etichetta="Note" name="note" defaultValue={(att.note as string | null) ?? ""} />
            </ModuloAzione>
          )}
        </div>
      </details>

      {att.personalizzato && ctx.puoGestire ? (
        <div className="mb-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
          <p className="mb-2 text-sm text-amber-900">
            Modificato a mano
            {att.data_programma && att.data_programma !== att.data
              ? ` (il programma lo prevedeva ${dataLunga.format(new Date(`${att.data_programma}T00:00:00Z`))})`
              : ""}
            . Puoi riportarlo come da programma.
          </p>
          <ModuloAzione azione={ripristinaDaProgramma.bind(null, id)} testoInvio="Riporta come da programma" variante="secondario">
            {null}
          </ModuloAzione>
        </div>
      ) : null}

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
