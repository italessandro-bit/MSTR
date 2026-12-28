import Link from "next/link";
import { notFound } from "next/navigation";
import { ModuloAzione } from "@/components/modulo-azione";
import { AreaTesto, Campo, Etichetta, Intestazione, Scelta, Scheda } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { data, oggiIso } from "@/lib/formato";
import { CampiRuoloPosizioni } from "@/components/campi-giocatore";
import { Avatar, Piedi } from "@/components/giocatore-icone";
import { aggiornaPersona, assegnaSquadra, chiudiAppartenenza, correggiAppartenenza, trasferisci } from "../../azioni";

type Appartenenza = {
  id: string;
  tipo: "giocatore" | "staff";
  natura: "principale" | "secondaria";
  responsabile: boolean;
  data_inizio: string;
  data_fine: string | null;
  motivo_chiusura: string | null;
  numero_maglia: number | null;
  ruolo_staff_id: string | null;
  squadra: { id: string; nome: string };
  ruolo_staff: { nome: string } | null;
};

function Sezione({ titolo, children }: { titolo: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-xl border border-slate-200">
      <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-semibold text-slate-700">
        {titolo}
      </summary>
      <div className="border-t border-slate-200 p-3">{children}</div>
    </details>
  );
}

export default async function SchedaPersona({ params, searchParams }: PageProps<"/persone/[id]">) {
  const { id } = await params;
  const { da } = await searchParams;
  // Torna da dove si è arrivati (solo percorsi interni conosciuti)
  const ritorno =
    typeof da === "string" && /^\/(squadre|partite)\/[0-9a-f-]+(\?vista=[a-z]+)?$/.test(da)
      ? { href: da, testo: da.startsWith("/partite") ? "Partita" : "Squadra" }
      : { href: "/persone", testo: "Persone" };
  const ctx = await richiediSocieta();

  const { data: persona } = await ctx.supabase.from("persona").select("*").eq("id", id).maybeSingle();
  if (!persona) notFound();

  const [{ data: profilo }, { data: righe }, { data: squadre }, { data: ruoliStaff }] = await Promise.all([
    ctx.supabase.from("profilo_giocatore").select("ruolo, posizioni, piede, modificato_il").eq("persona_id", id).maybeSingle(),
    ctx.supabase
      .from("appartenenza")
      .select(
        "id, tipo, natura, responsabile, data_inizio, data_fine, motivo_chiusura, numero_maglia, ruolo_staff_id, squadra (id, nome), ruolo_staff (nome)",
      )
      .eq("persona_id", id)
      .is("archiviato_il", null)
      .order("data_inizio", { ascending: false }),
    ctx.supabase.from("squadra").select("id, nome").eq("stato", "attiva").order("nome"),
    ctx.supabase.from("ruolo_staff").select("id, nome").is("archiviato_il", null).order("ordine"),
  ]);

  const oggi = oggiIso();
  const appartenenze = (righe ?? []) as unknown as Appartenenza[];
  const aperte = appartenenze.filter((a) => !a.data_fine || a.data_fine >= oggi);
  const chiuse = appartenenze.filter((a) => a.data_fine && a.data_fine < oggi);
  const giocatore = Boolean(profilo) || appartenenze.some((a) => a.tipo === "giocatore");
  const mancanti = [
    !persona.data_nascita && "data di nascita",
    !persona.telefono && !persona.email && "un contatto",
  ].filter(Boolean);

  return (
    <>
      <Intestazione
        titolo={`${persona.nome} ${persona.cognome}`}
        sottotitolo={persona.data_nascita ? `Nato/a il ${data(persona.data_nascita)}` : undefined}
        indietro={ritorno}
      />

      {giocatore ? (
        <Scheda className="mb-4 flex items-center gap-4">
          <Avatar nome={`${persona.nome} ${persona.cognome}`} dimensione={64} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-700">{profilo?.ruolo ?? "Ruolo non indicato"}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {(profilo?.posizioni ?? []).length > 0 ? (
                (profilo?.posizioni ?? []).map((sigla: string, i: number) => (
                  <span
                    key={sigla}
                    className={`rounded px-1.5 py-0.5 text-xs font-bold ${
                      i === 0 ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {sigla}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">Posizioni non indicate</span>
              )}
            </div>
          </div>
          <Piedi piede={profilo?.piede} />
        </Scheda>
      ) : null}

      <h2 className="mb-2 mt-2 text-sm font-bold uppercase tracking-wide text-slate-500">Squadre attuali</h2>
      {aperte.length === 0 ? (
        <Scheda className="mb-4">
          <p className="text-sm text-slate-600">Al momento non fa parte di nessuna squadra.</p>
          {ctx.puoGestire && giocatore ? (
            <div className="mt-3">
              <ModuloAzione azione={assegnaSquadra.bind(null, id)} testoInvio="Assegna alla squadra">
                <Scelta etichetta="Squadra" name="squadra" required defaultValue="">
                  <option value="" disabled>
                    Scegli…
                  </option>
                  {(squadre ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nome}
                    </option>
                  ))}
                </Scelta>
                <div className="grid grid-cols-2 gap-3">
                  <Campo etichetta="Dal giorno" name="data_inizio" type="date" defaultValue={oggi} required />
                  <Campo etichetta="Numero di maglia" name="numero_maglia" type="number" min={0} max={99} />
                </div>
              </ModuloAzione>
            </div>
          ) : null}
        </Scheda>
      ) : (
        <div className="mb-4 space-y-3">
          {aperte.map((a) => (
            <Scheda key={a.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link href={`/squadre/${a.squadra.id}`} className="text-lg font-bold">
                    {a.squadra.nome}
                  </Link>
                  <p className="text-sm text-slate-600">
                    {a.tipo === "giocatore"
                      ? [a.numero_maglia !== null ? `n. ${a.numero_maglia}` : null, profilo?.ruolo ?? "Giocatore"]
                          .filter(Boolean)
                          .join(" · ")
                      : a.ruolo_staff?.nome}{" "}
                    · dal {data(a.data_inizio)}
                    {a.data_fine ? ` al ${data(a.data_fine)}` : ""}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {a.responsabile ? <Etichetta tono="accento">Responsabile</Etichetta> : null}
                </div>
              </div>

              {ctx.puoGestire ? (
                <div className="mt-3 space-y-2">
                  <Sezione titolo="Modifica o correggi un errore">
                    <p className="mb-3 text-xs text-slate-500">
                      Usa questa opzione per correggere dati inseriti male. Per un vero cambio di squadra usa
                      &quot;Trasferisci&quot;, così lo storico resta corretto.
                    </p>
                    <ModuloAzione azione={correggiAppartenenza.bind(null, a.id)} testoInvio="Salva correzione">
                      {a.tipo === "giocatore" ? (
                        <Campo
                          etichetta="Numero di maglia"
                          name="numero_maglia"
                          type="number"
                          min={0}
                          max={99}
                          defaultValue={a.numero_maglia ?? ""}
                        />
                      ) : (
                        <>
                          <Scelta etichetta="Ruolo nello staff" name="ruolo_staff" defaultValue={a.ruolo_staff_id ?? ""}>
                            {(ruoliStaff ?? []).map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.nome}
                              </option>
                            ))}
                          </Scelta>
                          <label className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              name="responsabile"
                              defaultChecked={a.responsabile}
                              className="h-5 w-5 accent-emerald-700"
                            />
                            Allenatore responsabile
                          </label>
                        </>
                      )}
                      <Campo etichetta="In squadra dal" name="data_inizio" type="date" defaultValue={a.data_inizio} required />
                    </ModuloAzione>
                  </Sezione>

                  {a.tipo === "giocatore" && !a.data_fine ? (
                    <Sezione titolo="Trasferisci ad altra squadra">
                      <ModuloAzione azione={trasferisci.bind(null, a.id)} testoInvio="Registra trasferimento">
                        <Scelta etichetta="Nuova squadra" name="squadra" required defaultValue="">
                          <option value="" disabled>
                            Scegli…
                          </option>
                          {(squadre ?? [])
                            .filter((s) => s.id !== a.squadra.id)
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.nome}
                              </option>
                            ))}
                        </Scelta>
                        <Campo etichetta="Dal giorno" name="data" type="date" defaultValue={oggi} required />
                      </ModuloAzione>
                    </Sezione>
                  ) : null}

                  {!a.data_fine ? (
                    <Sezione titolo={a.tipo === "giocatore" ? "Togli dalla rosa" : "Chiudi l'incarico"}>
                      <ModuloAzione
                        azione={chiudiAppartenenza.bind(null, a.id)}
                        testoInvio="Conferma uscita"
                        variante="pericolo"
                      >
                        <p className="text-xs text-slate-500">
                          L&apos;anagrafica e lo storico restano consultabili.
                        </p>
                        <Campo etichetta="Ultimo giorno in squadra" name="data_fine" type="date" defaultValue={oggi} required />
                        <Scelta etichetta="Motivo" name="motivo" required defaultValue="">
                          <option value="" disabled>
                            Scegli…
                          </option>
                          <option>Fine stagione</option>
                          <option>Trasferimento ad altra società</option>
                          <option>Ritiro</option>
                          <option>Altro</option>
                        </Scelta>
                      </ModuloAzione>
                    </Sezione>
                  ) : null}
                </div>
              ) : null}
            </Scheda>
          ))}
        </div>
      )}

      {chiuse.length > 0 ? (
        <>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Storico</h2>
          <ul className="mb-4 space-y-2">
            {chiuse.map((a) => (
              <li key={a.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
                <span className="font-semibold">{a.squadra.nome}</span>
                <span className="text-slate-600">
                  {" "}
                  · {a.tipo === "giocatore" ? "Giocatore" : a.ruolo_staff?.nome} · {data(a.data_inizio)} –{" "}
                  {data(a.data_fine)}
                </span>
                {a.motivo_chiusura ? <span className="block text-slate-500">{a.motivo_chiusura}</span> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Anagrafica</h2>
      {mancanti.length > 0 ? (
        <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Dati utili mancanti: {mancanti.join(", ")}.
        </p>
      ) : null}
      <Scheda>
        <ModuloAzione azione={aggiornaPersona.bind(null, id)} testoInvio="Salva anagrafica">
          <fieldset disabled={!ctx.puoGestire} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Campo etichetta="Nome" name="nome" defaultValue={persona.nome} required />
              <Campo etichetta="Cognome" name="cognome" defaultValue={persona.cognome} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Campo etichetta="Data di nascita" name="data_nascita" type="date" defaultValue={persona.data_nascita ?? ""} />
              <Scelta etichetta="Sesso" name="sesso" defaultValue={persona.sesso ?? ""}>
                <option value="">—</option>
                <option value="M">M</option>
                <option value="F">F</option>
              </Scelta>
            </div>
            <Campo etichetta="Luogo di nascita" name="luogo_nascita" defaultValue={persona.luogo_nascita ?? ""} />
            <div className="grid grid-cols-2 gap-3">
              <Campo
                etichetta="Codice fiscale"
                name="codice_fiscale"
                defaultValue={persona.codice_fiscale ?? ""}
                maxLength={16}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base uppercase"
              />
              <Campo etichetta="N. tessera" name="numero_tessera" defaultValue={persona.numero_tessera ?? ""} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Campo etichetta="Telefono" name="telefono" type="tel" defaultValue={persona.telefono ?? ""} />
              <Campo etichetta="Email" name="email" type="email" defaultValue={persona.email ?? ""} />
            </div>
            {giocatore ? (
              <>
                <CampiRuoloPosizioni ruolo={profilo?.ruolo} posizioni={profilo?.posizioni ?? []} />
                <Scelta etichetta="Piede" name="piede" defaultValue={profilo?.piede ?? ""}>
                  <option value="">—</option>
                  <option value="destro">Destro</option>
                  <option value="sinistro">Sinistro</option>
                  <option value="ambidestro">Ambidestro</option>
                </Scelta>
              </>
            ) : null}
            <AreaTesto etichetta="Note" name="note" defaultValue={persona.note ?? ""} />
          </fieldset>
        </ModuloAzione>
      </Scheda>
    </>
  );
}
