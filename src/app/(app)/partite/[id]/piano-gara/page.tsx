import Link from "next/link";
import { notFound } from "next/navigation";
import { CampiProfilo, MappaProfilo, RiassuntoProfilo } from "@/components/campi-profilo";
import { ModuloAzione } from "@/components/modulo-azione";
import { titoloPartita } from "@/components/partita-ui";
import { AreaTesto, Etichetta, Intestazione, Scelta, classiBottone } from "@/components/ui";
import { moduliPer } from "@/lib/bordocampo/moduli";
import { richiediSocieta } from "@/lib/contesto";
import { uno } from "@/lib/dati";
import { data as formattaData } from "@/lib/formato";
import { leggiProfilo, profiloVuotoDavvero, testoOpzione } from "@/lib/piano-gara";
import { caricaCatalogo } from "@/lib/catalogo-gioco";
import { applicaTattica, riprendiAvversario, salvaAvversario, salvaNoi, salvaNotePiano } from "../../../azioni";

const SEZIONI = [
  { id: "avversario", testo: "Avversario" },
  { id: "noi", testo: "Noi" },
  { id: "note", testo: "Note" },
] as const;

export default async function PianoGara({ params, searchParams }: PageProps<"/partite/[id]/piano-gara">) {
  const { id } = await params;
  const sp = await searchParams;
  const sezione = SEZIONI.find((s) => s.id === sp.sezione)?.id ?? "avversario";
  const ctx = await richiediSocieta();

  const [{ data: att }, { data: piano }] = await Promise.all([
    ctx.supabase
      .from("attivita")
      .select("id, data, squadra_id, partita (avversario, in_casa, giocatori_per_parte)")
      .eq("id", id)
      .eq("tipo", "partita")
      .maybeSingle(),
    ctx.supabase.from("piano_gara").select("avversario, tattica_id, noi, note").eq("attivita_id", id).maybeSingle(),
  ]);
  if (!att) notFound();
  const partita = uno(att.partita as unknown) as { avversario: string; in_casa: boolean; giocatori_per_parte: number } | null;
  if (!partita) notFound();
  const squadraId = att.squadra_id as string;

  const [{ data: tattiche }, { data: precedenti }, catalogo] = await Promise.all([
    ctx.supabase
      .from("tattica")
      .select("id, nome, principale, giocatori_per_parte, profilo")
      .eq("squadra_id", squadraId)
      .is("archiviato_il", null)
      .order("principale", { ascending: false })
      .order("nome"),
    // Piani gara di altre partite contro lo stesso avversario (es. andata)
    ctx.supabase
      .from("attivita")
      .select("id, data, partita!inner (avversario), piano_gara!inner (avversario)")
      .eq("squadra_id", squadraId)
      .eq("tipo", "partita")
      .is("archiviato_il", null)
      .neq("id", id)
      .ilike("partita.avversario", partita.avversario.replace(/[%_\\]/g, "\\$&"))
      .order("data", { ascending: false })
      .limit(3),
    caricaCatalogo(ctx),
  ]);

  const avversario = leggiProfilo(piano?.avversario);
  const noi = piano?.noi ? leggiProfilo(piano.noi) : null;
  const elencoTattiche = tattiche ?? [];
  const base = elencoTattiche.find((t) => t.id === piano?.tattica_id) ?? null;
  const modificata = Boolean(noi && base && JSON.stringify(noi) !== JSON.stringify(leggiProfilo(base.profilo)));
  const moduli = moduliPer(partita.giocatori_per_parte).map((m) => m.nome);
  const daRiprendere = (precedenti ?? []).find((p) => {
    const pg = uno(p.piano_gara as unknown) as { avversario: unknown } | null;
    return pg && !profiloVuotoDavvero(leggiProfilo(pg.avversario));
  });
  const avversarioVuoto = profiloVuotoDavvero(avversario);
  const puo = ctx.puoGestire;

  return (
    <>
      <Intestazione
        titolo="Piano gara"
        sottotitolo={`${titoloPartita(ctx.societa.nome, partita.avversario, partita.in_casa)} · ${formattaData(att.data as string)}`}
        indietro={{ href: `/partite/${id}`, testo: "Partita" }}
      />

      <div className="mb-4 grid grid-cols-3 rounded-xl bg-slate-200/70 p-1 text-sm font-semibold">
        {SEZIONI.map((s) => (
          <Link
            key={s.id}
            replace
            href={`/partite/${id}/piano-gara${s.id === "avversario" ? "" : `?sezione=${s.id}`}`}
            className={`rounded-lg py-2 text-center ${sezione === s.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            {s.testo}
          </Link>
        ))}
      </div>

      {sezione === "avversario" ? (
        <section>
          <p className="mb-3 text-sm text-slate-600">
            Come gioca <b>{partita.avversario}</b>. Per ogni modulo alternativo indica quando lo usano e la nostra
            contromossa.{" "}
            <Link href="/societa/gioco" className="font-semibold text-emerald-700">
              Personalizza le voci
            </Link>
          </p>
          {puo && avversarioVuoto && daRiprendere ? (
            <div className="mb-3 rounded-2xl border border-sky-200 bg-sky-50 p-3">
              <p className="mb-2 text-sm text-sky-900">
                C&apos;è già una scheda di {partita.avversario} dalla partita del {formattaData(daRiprendere.data as string)}.
              </p>
              <ModuloAzione azione={riprendiAvversario.bind(null, id, daRiprendere.id as string)} testoInvio="Riprendi quella scheda" variante="secondario">
                {null}
              </ModuloAzione>
            </div>
          ) : null}
          <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-3">
            <MappaProfilo profilo={avversario} catalogo={catalogo} giocatori={partita.giocatori_per_parte} />
            {profiloVuotoDavvero(avversario) ? <p className="text-sm text-slate-500">Compila la scheda: qui comparirà la mappa.</p> : null}
          </div>
          {puo ? (
            <ModuloAzione azione={salvaAvversario.bind(null, id)} testoInvio="Salva scheda avversario">
              <CampiProfilo prefisso="avv" valori={avversario} moduli={moduli} contromosse catalogo={catalogo} giocatori={partita.giocatori_per_parte} />
            </ModuloAzione>
          ) : (
            <RiassuntoProfilo profilo={avversario} catalogo={catalogo} />
          )}
        </section>
      ) : null}

      {sezione === "noi" ? (
        <section className="space-y-4">
          {/* Promemoria dell'avversario e dei suoi "SE" */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">L&apos;avversario</p>
            <MappaProfilo profilo={avversario} catalogo={catalogo} giocatori={partita.giocatori_per_parte} />
            <div className="mt-2">
              <RiassuntoProfilo profilo={avversario} catalogo={catalogo} vuoto="Scheda avversario non compilata." />
            </div>
            {avversario.alternative.length ? (
              <ul className="mt-2 space-y-1.5 border-t border-slate-100 pt-2">
                {avversario.alternative.map((a, i) => (
                  <li key={i} className="text-sm">
                    <span className="font-semibold">SE</span> {a.quando ? (testoOpzione(catalogo, a.quando) ?? "").toLowerCase() : "cambia"}, passa al{" "}
                    <b>{a.modulo}</b>
                    {a.contromossa ? (
                      <>
                        {" "}
                        <span className="font-semibold text-emerald-700">→ noi:</span> {a.contromossa}
                      </>
                    ) : (
                      <span className="text-slate-400"> → contromossa da decidere</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {elencoTattiche.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-600">
              La squadra non ha ancora tattiche standard.{" "}
              <Link href={`/squadre/${squadraId}/tattiche`} className="font-semibold text-emerald-700">
                Crea la prima
              </Link>
            </div>
          ) : puo ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                {noi ? (
                  <>
                    <span>Partenza:</span>
                    <b>{base?.nome ?? "tattica eliminata"}</b>
                    {modificata ? <Etichetta tono="ambra">Modificata per questa partita</Etichetta> : <Etichetta tono="verde">Come la standard</Etichetta>}
                  </>
                ) : (
                  <span className="font-semibold">Scegli la tattica di partenza</span>
                )}
              </div>
              <ModuloAzione
                azione={applicaTattica.bind(null, id)}
                testoInvio={noi ? "Riparti da questa tattica" : "Usa questa tattica"}
                variante={noi ? "secondario" : "primario"}
              >
                <Scelta etichetta="Tattica" name="tattica_id" defaultValue={(base ?? elencoTattiche[0]).id as string}>
                  {elencoTattiche.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome}
                      {t.principale ? " (principale)" : ""}
                      {t.giocatori_per_parte !== partita.giocatori_per_parte ? ` · ${t.giocatori_per_parte} vs ${t.giocatori_per_parte}` : ""}
                    </option>
                  ))}
                </Scelta>
                {noi && modificata ? (
                  <p className="text-xs text-amber-800">Ripartendo, le modifiche fatte per questa partita si perdono.</p>
                ) : null}
              </ModuloAzione>
              <Link href={`/squadre/${squadraId}/tattiche`} className="mt-2 block text-center text-xs font-semibold text-emerald-700">
                Gestisci le tattiche della squadra
              </Link>
            </div>
          ) : null}

          {noi ? (
            <div className="rounded-2xl border border-emerald-200 bg-white p-3">
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700">Noi in questa partita</p>
              <MappaProfilo profilo={noi} catalogo={catalogo} giocatori={partita.giocatori_per_parte} />
            </div>
          ) : null}

          {noi ? (
            puo ? (
              <ModuloAzione azione={salvaNoi.bind(null, id)} testoInvio="Salva per questa partita">
                <p className="text-xs text-slate-500">Le modifiche valgono solo per questa partita: la tattica standard non cambia.</p>
                <CampiProfilo prefisso="noi" valori={noi} moduli={moduli} catalogo={catalogo} giocatori={partita.giocatori_per_parte} />
              </ModuloAzione>
            ) : (
              <RiassuntoProfilo profilo={noi} catalogo={catalogo} />
            )
          ) : null}
        </section>
      ) : null}

      {sezione === "note" ? (
        <section>
          {puo ? (
            <ModuloAzione azione={salvaNotePiano.bind(null, id)} testoInvio="Salva note">
              <AreaTesto
                etichetta="Palle inattive, obiettivi, cose da ricordare"
                name="note"
                rows={8}
                defaultValue={(piano?.note as string | null) ?? ""}
              />
            </ModuloAzione>
          ) : (
            <p className="whitespace-pre-wrap text-sm">{(piano?.note as string | null) || "Nessuna nota."}</p>
          )}
          <Link href={`/partite/${id}`} className={`${classiBottone.secondario} mt-4 w-full`}>
            Torna alla partita
          </Link>
        </section>
      ) : null}
    </>
  );
}
