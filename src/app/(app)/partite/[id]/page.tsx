import Link from "next/link";
import { notFound } from "next/navigation";
import { CampiPartita } from "@/components/campi-partita";
import { ModuloAzione } from "@/components/modulo-azione";
import { Etichetta, Intestazione, Scelta, Scheda } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { data as formattaData } from "@/lib/formato";
import { RUOLI, ordineRuolo } from "@/lib/ruoli";
import { conProfilo, uno } from "@/lib/dati";
import {
  aggiornaPartita,
  aggiungiConvocatoEsterno,
  annullaPartita,
  salvaConvocati,
} from "../../azioni";

type Persona = {
  id: string;
  nome: string;
  cognome: string;
  profilo_giocatore: { ruolo: string | null; posizioni: string[] } | null;
};

type Candidato = {
  persona: Persona;
  squadra: string | null; // squadra di appartenenza, se diversa da quella della partita
  convocato: boolean;
  maglia: number | null;
};

const PLURALI: Record<string, string> = {
  Portiere: "Portieri",
  Difensore: "Difensori",
  Centrocampista: "Centrocampisti",
  Attaccante: "Attaccanti",
};

const NOMI_TIPO: Record<string, string> = {
  campionato: "Campionato",
  torneo: "Torneo",
  coppa: "Coppa",
  amichevole: "Amichevole",
};

export default async function SchedaPartita({ params, searchParams }: PageProps<"/partite/[id]">) {
  const { id } = await params;
  const { tutti } = await searchParams;
  const ctx = await richiediSocieta();

  const { data: att } = await ctx.supabase
    .from("attivita")
    .select(
      "id, data, ora, luogo, stato, squadra (id, nome), partita (avversario, in_casa, giocatori_per_parte, numero_tempi, durata_tempo_min, rientri_ammessi, max_sostituzioni, competizione (nome, tipo))",
    )
    .eq("id", id)
    .eq("tipo", "partita")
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
    competizione: { nome: string; tipo: string } | null;
  };
  const partita = uno(att.partita as unknown) as Partita;
  if (!partita) notFound();
  const squadra = att.squadra as unknown as { id: string; nome: string };

  const [{ data: rosaRighe }, { data: partecipazioni }, { data: altri }] = await Promise.all([
    ctx.supabase
      .from("appartenenza")
      .select("numero_maglia, persona (id, nome, cognome, profilo_giocatore (ruolo, posizioni))")
      .eq("squadra_id", squadra.id)
      .eq("tipo", "giocatore")
      .is("archiviato_il", null)
      .lte("data_inizio", att.data)
      .or(`data_fine.is.null,data_fine.gte.${att.data}`),
    ctx.supabase
      .from("partecipazione")
      .select(
        "persona_id, convocato, numero_maglia, squadra (id, nome), persona (id, nome, cognome, profilo_giocatore (ruolo, posizioni))",
      )
      .eq("attivita_id", id),
    ctx.supabase
      .from("appartenenza")
      .select("persona (id, nome, cognome), squadra (id, nome)")
      .eq("tipo", "giocatore")
      .neq("squadra_id", squadra.id)
      .is("archiviato_il", null)
      .lte("data_inizio", att.data)
      .or(`data_fine.is.null,data_fine.gte.${att.data}`),
  ]);

  type Partecipazione = {
    persona_id: string;
    convocato: boolean;
    numero_maglia: number | null;
    squadra: { id: string; nome: string } | null;
    persona: Persona;
  };
  const parts = ((partecipazioni ?? []) as unknown as Partecipazione[]).map((p) => ({
    ...p,
    persona: conProfilo(p.persona),
  }));
  const perPersona = new Map(parts.map((p) => [p.persona_id, p]));
  const rosa = ((rosaRighe ?? []) as unknown as { numero_maglia: number | null; persona: Persona }[]).map((r) => ({
    ...r,
    persona: conProfilo(r.persona),
  }));
  const selezionaTutti = tutti === "1";

  const candidati: Candidato[] = [
    ...rosa.map((r) => {
      const p = perPersona.get(r.persona.id);
      return {
        persona: r.persona,
        squadra: null,
        convocato: p ? p.convocato : selezionaTutti,
        maglia: p?.numero_maglia ?? r.numero_maglia,
      };
    }),
    ...parts
      .filter((p) => !rosa.some((r) => r.persona.id === p.persona_id))
      .map((p) => ({
        persona: p.persona,
        squadra: p.squadra?.nome ?? "altra squadra",
        convocato: p.convocato,
        maglia: p.numero_maglia,
      })),
  ];

  const ordinati = candidati.sort(
    (a, b) =>
      ordineRuolo(a.persona.profilo_giocatore?.ruolo) - ordineRuolo(b.persona.profilo_giocatore?.ruolo) ||
      (a.maglia ?? 999) - (b.maglia ?? 999) ||
      a.persona.cognome.localeCompare(b.persona.cognome),
  );
  const gruppi = [...RUOLI, null]
    .map((r) => ({
      titolo: r ? PLURALI[r] : "Ruolo non indicato",
      membri: ordinati.filter((c) => (c.persona.profilo_giocatore?.ruolo ?? null) === r),
    }))
    .filter((g) => g.membri.length > 0);

  const convocati = candidati.filter((c) => c.convocato).length;
  const esterniDisponibili = ((altri ?? []) as unknown as {
    persona: { id: string; nome: string; cognome: string };
    squadra: { id: string; nome: string };
  }[])
    .filter((a) => !perPersona.has(a.persona.id))
    .sort(
      (a, b) =>
        a.squadra.nome.localeCompare(b.squadra.nome) || a.persona.cognome.localeCompare(b.persona.cognome),
    );

  const annullata = att.stato === "annullata";
  const titolo = partita.in_casa
    ? `${squadra.nome} – ${partita.avversario}`
    : `${partita.avversario} – ${squadra.nome}`;
  const sottotitolo = [
    formattaData(att.data) + (att.ora ? ` · ore ${String(att.ora).slice(0, 5)}` : ""),
    partita.competizione ? partita.competizione.nome : NOMI_TIPO.amichevole,
    att.luogo,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <Intestazione
        titolo={titolo}
        sottotitolo={sottotitolo}
        indietro={{ href: `/squadre/${squadra.id}?vista=partite`, testo: squadra.nome }}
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

      <Link
        href={`/bordocampo/${id}`}
        className={`mb-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl text-base font-bold ${
          att.stato === "conclusa" ? "border border-slate-300 bg-white text-slate-800" : "bg-slate-900 text-white"
        }`}
      >
        {att.stato === "conclusa"
          ? "Riepilogo della partita"
          : att.stato === "in_corso"
            ? "Torna al Bordocampo"
            : "Apri il Bordocampo"}
      </Link>

      <div className="mb-2 flex items-end justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Convocati ({convocati})</h2>
        {ctx.puoGestire && parts.length === 0 && !selezionaTutti ? (
          <Link href={`/partite/${id}?tutti=1`} className="text-sm font-semibold text-emerald-700">
            Seleziona tutta la rosa
          </Link>
        ) : null}
      </div>

      {candidati.length === 0 ? (
        <Scheda className="mb-4">
          <p className="text-sm text-slate-600">La rosa della squadra è vuota.</p>
        </Scheda>
      ) : (
        <Scheda className="mb-4">
          <ModuloAzione azione={salvaConvocati.bind(null, id)} testoInvio="Salva convocati">
            <fieldset disabled={!ctx.puoGestire} className="space-y-4">
              {gruppi.map((g) => (
                <div key={g.titolo}>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">{g.titolo}</p>
                  <ul className="divide-y divide-slate-100">
                    {g.membri.map((c) => (
                      <li key={c.persona.id} className="flex items-center gap-3 py-2">
                        <input type="hidden" name="candidati" value={c.persona.id} />
                        <label className="flex min-w-0 flex-1 items-center gap-3">
                          <input
                            type="checkbox"
                            name="convocati"
                            value={c.persona.id}
                            defaultChecked={c.convocato}
                            className="h-6 w-6 shrink-0 accent-emerald-700"
                          />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">
                              {c.persona.cognome} {c.persona.nome}
                            </span>
                            <span className="block truncate text-xs text-slate-500">
                              {[
                                c.persona.profilo_giocatore?.posizioni?.join(" · "),
                                c.squadra ? `dalla ${c.squadra}` : null,
                              ]
                                .filter(Boolean)
                                .join(" — ") || "Posizioni non indicate"}
                            </span>
                          </span>
                        </label>
                        <input
                          name={`maglia_${c.persona.id}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={99}
                          defaultValue={c.maglia ?? ""}
                          placeholder="N."
                          aria-label={`Numero di maglia di ${c.persona.nome} ${c.persona.cognome}`}
                          className="w-16 rounded-lg border border-slate-300 px-2 py-2 text-center text-base"
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </fieldset>
          </ModuloAzione>
        </Scheda>
      )}

      {ctx.puoGestire && esterniDisponibili.length > 0 ? (
        <details className="mb-4 rounded-2xl border border-slate-200 bg-white">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-slate-700">
            + Convoca un giocatore di un&apos;altra squadra
          </summary>
          <div className="border-t border-slate-200 p-4">
            <p className="mb-3 text-xs text-slate-500">
              Il giocatore resta della sua squadra: partecipa solo a questa partita.
            </p>
            <ModuloAzione azione={aggiungiConvocatoEsterno.bind(null, id)} testoInvio="Aggiungi ai convocati">
              <Scelta etichetta="Giocatore" name="persona" required defaultValue="">
                <option value="" disabled>
                  Scegli…
                </option>
                {esterniDisponibili.map((a) => (
                  <option key={a.persona.id} value={a.persona.id}>
                    {a.persona.cognome} {a.persona.nome} ({a.squadra.nome})
                  </option>
                ))}
              </Scelta>
            </ModuloAzione>
          </div>
        </details>
      ) : null}

      {ctx.puoGestire ? (
        <details className="mb-4 rounded-2xl border border-slate-200 bg-white">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-slate-700">
            Modifica dati della partita
          </summary>
          <div className="space-y-4 border-t border-slate-200 p-4">
            <ModuloAzione azione={aggiornaPartita.bind(null, id)} testoInvio="Salva modifiche">
              <CampiPartita valori={{ ...partita, data: att.data, ora: att.ora, luogo: att.luogo }} />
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
    </>
  );
}
