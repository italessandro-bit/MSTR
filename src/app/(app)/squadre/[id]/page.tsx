import Link from "next/link";
import { notFound } from "next/navigation";
import { Etichetta, Intestazione, Scheda, Vuoto, classiBottone } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { data, oggiIso } from "@/lib/formato";
import { RUOLI, ordineRuolo } from "@/lib/ruoli";
import { conProfilo, uno } from "@/lib/dati";
import { nomeCampo } from "@/lib/luoghi";
import { SettimanaSquadra, prossimiSetteGiorni, type AttivitaSettimana } from "@/components/settimana-squadra";
import { Avatar, Piedi } from "@/components/giocatore-icone";

type Membro = {
  id: string;
  tipo: "giocatore" | "staff";
  natura: "principale" | "secondaria";
  responsabile: boolean;
  data_inizio: string;
  data_fine: string | null;
  motivo_chiusura: string | null;
  numero_maglia: number | null;
  persona: {
    id: string;
    nome: string;
    cognome: string;
    data_nascita: string | null;
    profilo_giocatore: { ruolo: string | null; posizioni: string[]; piede: string | null } | null;
  };
  ruolo_staff: { nome: string; ordine: number } | null;
};

const PLURALI: Record<string, string> = {
  Portiere: "Portieri",
  Difensore: "Difensori",
  Centrocampista: "Centrocampisti",
  Attaccante: "Attaccanti",
};

const VISTE = [
  { id: "rosa", testo: "Rosa" },
  { id: "staff", testo: "Staff" },
  { id: "storico", testo: "Storico" },
] as const;

export default async function PaginaSquadra({ params, searchParams }: PageProps<"/squadre/[id]">) {
  const { id } = await params;
  const { vista: vistaParam } = await searchParams;
  const vista = VISTE.find((v) => v.id === vistaParam)?.id ?? "rosa";
  const ctx = await richiediSocieta();

  const oggi = oggiIso();
  const giorni = prossimiSetteGiorni(oggi);
  const [{ data: squadra }, { data: config }, { data: righe }, { data: settimana }] = await Promise.all([
    ctx.supabase.from("squadra").select("id, nome, stato, anno_nascita_da, anno_nascita_a").eq("id", id).maybeSingle(),
    ctx.supabase
      .from("squadra_stagione")
      .select("livello, fascia_eta, categoria (nome)")
      .eq("squadra_id", id)
      .eq("stagione_id", ctx.stagione.id)
      .maybeSingle(),
    ctx.supabase
      .from("appartenenza")
      .select(
        "id, tipo, natura, responsabile, data_inizio, data_fine, motivo_chiusura, numero_maglia, persona (id, nome, cognome, data_nascita, profilo_giocatore (ruolo, posizioni, piede)), ruolo_staff (nome, ordine)",
      )
      .eq("squadra_id", id)
      .is("archiviato_il", null),
    ctx.supabase
      .from("attivita")
      .select("id, tipo, data, ora, ora_fine, stato, luogo, campo (nome, luogo (nome)), partita (avversario, in_casa, competizione (nome))")
      .eq("squadra_id", id)
      .is("archiviato_il", null)
      .gte("data", giorni[0])
      .lte("data", giorni[6]),
  ]);
  if (!squadra) notFound();

  // Assenze preavvisate dei prossimi 7 giorni, per contare i disponibili
  const idPersone = [...new Set(((righe ?? []) as unknown as Membro[]).map((m) => m.persona.id))];
  const { data: assenze } = idPersone.length
    ? await ctx.supabase
        .from("assenza")
        .select("persona_id, data_inizio, data_fine")
        .in("persona_id", idPersone)
        .is("archiviato_il", null)
        .lte("data_inizio", giorni[6])
        .gte("data_fine", giorni[0])
    : { data: [] };
  const disponibiliIl = (g: string) => {
    const nelGiorno = ((righe ?? []) as unknown as Membro[]).filter(
      (m) => m.data_inizio <= g && (!m.data_fine || m.data_fine >= g),
    );
    const assente = (pid: string) =>
      (assenze ?? []).some((a) => a.persona_id === pid && a.data_inizio <= g && a.data_fine >= g);
    const conta = (tipo: Membro["tipo"]) => {
      const persone = [...new Set(nelGiorno.filter((m) => m.tipo === tipo).map((m) => m.persona.id))];
      return { tot: persone.length, n: persone.filter((pid) => !assente(pid)).length };
    };
    const r = conta("giocatore");
    const s = conta("staff");
    return { ragazzi: r.n, totRagazzi: r.tot, mister: s.n, totMister: s.tot };
  };



  const membri = ((righe ?? []) as unknown as Membro[]).map((m) => ({ ...m, persona: conProfilo(m.persona) }));
  const attivo = (m: Membro) => m.data_inizio <= oggi && (!m.data_fine || m.data_fine >= oggi);
  const futuro = (m: Membro) => m.data_inizio > oggi;

  const fuoriQuota = (m: Membro) => {
    const anno = m.persona.data_nascita ? Number(m.persona.data_nascita.slice(0, 4)) : null;
    if (!anno || !squadra.anno_nascita_da) return false;
    return anno < squadra.anno_nascita_da || anno > (squadra.anno_nascita_a ?? squadra.anno_nascita_da);
  };

  const rosa = membri
    .filter((m) => m.tipo === "giocatore" && (attivo(m) || futuro(m)))
    .sort(
      (a, b) =>
        ordineRuolo(a.persona.profilo_giocatore?.ruolo) - ordineRuolo(b.persona.profilo_giocatore?.ruolo) ||
        (a.numero_maglia ?? 999) - (b.numero_maglia ?? 999) ||
        a.persona.cognome.localeCompare(b.persona.cognome),
    );
  const gruppiRosa = [...RUOLI, null].map((r) => ({
    titolo: r ? PLURALI[r] : "Ruolo non indicato",
    membri: rosa.filter((m) => (m.persona.profilo_giocatore?.ruolo ?? null) === r),
  })).filter((g) => g.membri.length > 0);
  const staff = membri
    .filter((m) => m.tipo === "staff" && (attivo(m) || futuro(m)))
    .sort(
      (a, b) =>
        Number(b.responsabile) - Number(a.responsabile) ||
        (a.ruolo_staff?.ordine ?? 99) - (b.ruolo_staff?.ordine ?? 99),
    );
  const storico = membri
    .filter((m) => m.data_fine && m.data_fine < oggi)
    .sort((a, b) => (b.data_fine ?? "").localeCompare(a.data_fine ?? ""));

  const categoria = (config?.categoria as unknown as { nome: string } | null)?.nome;
  const sottotitolo = [categoria, config?.livello, config?.fascia_eta, `Stagione ${ctx.stagione.nome}`]
    .filter(Boolean)
    .join(" · ");
  const numeriDoppi = new Set(
    rosa
      .map((m) => m.numero_maglia)
      .filter((n, i, arr) => n !== null && arr.indexOf(n) !== i),
  );
  const senzaResponsabile = staff.every((m) => !m.responsabile);

  return (
    <>
      <Intestazione titolo={squadra.nome} sottotitolo={sottotitolo} indietro={{ href: "/", testo: "Squadre" }} />

      <Link
        href={`/squadre/${id}/presenze`}
        className="mb-5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm active:scale-[0.99]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="17" rx="2" />
            <path d="M3 9h18M8 2v4M16 2v4M8 14l2 2 4-4" />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Presenze e assenze</span>
          <span className="block text-xs text-slate-600">Segna chi manca e perché, giorno per giorno</span>
        </span>
        <span className="text-slate-400">›</span>
      </Link>

      <SettimanaSquadra
        societa={ctx.societa.nome}
        giorni={giorni}
        attivita={(settimana ?? []).map((a) => {
          const p = uno(a.partita as unknown) as {
            avversario: string;
            in_casa: boolean;
            competizione: { nome: string } | null;
          } | null;
          return {
            id: a.id as string,
            tipo: a.tipo as AttivitaSettimana["tipo"],
            data: a.data as string,
            ora: a.ora as string | null,
            ora_fine: a.ora_fine as string | null,
            stato: a.stato as string,
            luogo: a.campo ? nomeCampo(a.campo as unknown as { nome: string; luogo: { nome: string } | null }) : (a.luogo as string | null),
            avversario: p?.avversario ?? null,
            in_casa: p?.in_casa ?? null,
            competizione: uno(p?.competizione as unknown as { nome: string } | null)?.nome ?? null,
            disponibili: disponibiliIl(a.data as string),
          };
        })}
      />

      <div className="mb-4 grid grid-cols-3 rounded-xl bg-slate-200/70 p-1 text-sm font-semibold">
        {VISTE.map((v) => (
          <Link
            key={v.id}
            href={`/squadre/${id}${v.id === "rosa" ? "" : `?vista=${v.id}`}`}
            className={`rounded-lg py-2 text-center ${
              vista === v.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            {v.testo}
            {v.id === "rosa" ? ` (${rosa.length})` : v.id === "staff" ? ` (${staff.length})` : ""}
          </Link>
        ))}
      </div>

      {vista === "rosa" ? (
        <section className="space-y-3">
          {ctx.puoGestire ? (
            <Link href={`/squadre/${id}/aggiungi?tipo=giocatore`} className={`${classiBottone.primario} w-full`}>
              + Aggiungi giocatore
            </Link>
          ) : null}
          {numeriDoppi.size > 0 ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Attenzione: numero di maglia usato da più giocatori ({[...numeriDoppi].join(", ")}).
            </p>
          ) : null}
          {rosa.length === 0 ? (
            <Vuoto>La rosa è vuota.</Vuoto>
          ) : (
            <div className="space-y-4">
              {gruppiRosa.map((g) => (
                <div key={g.titolo}>
                  <h2 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
                    {g.titolo} ({g.membri.length})
                  </h2>
                  <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    {g.membri.map((m) => (
                    <li key={m.id}>
                      <Link
                        href={`/persone/${m.persona.id}?da=${encodeURIComponent(`/squadre/${id}`)}`}
                        className="flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50"
                      >
                        <span className="relative">
                          <Avatar nome={`${m.persona.nome} ${m.persona.cognome}`} dimensione={44} />
                          <span className="absolute -bottom-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-700 px-1 text-[11px] font-bold text-white ring-2 ring-white">
                            {m.numero_maglia ?? "–"}
                          </span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">
                            {m.persona.cognome} {m.persona.nome}
                          </span>
                          <span className="mt-0.5 flex flex-wrap gap-1">
                            {m.persona.profilo_giocatore?.posizioni?.length ? (
                              m.persona.profilo_giocatore.posizioni.map((sigla, i) => (
                                <span
                                  key={sigla}
                                  className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                                    i === 0 ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {sigla}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-slate-500">Posizioni non indicate</span>
                            )}
                            {futuro(m) ? <Etichetta tono="ambra">Dal {data(m.data_inizio)}</Etichetta> : null}
                            {fuoriQuota(m) ? <Etichetta tono="ambra">Fuori quota</Etichetta> : null}
                          </span>
                        </span>
                        <Piedi piede={m.persona.profilo_giocatore?.piede} />
                      </Link>
                    </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {vista === "staff" ? (
        <section className="space-y-3">
          {ctx.puoGestire ? (
            <Link href={`/squadre/${id}/aggiungi?tipo=staff`} className={`${classiBottone.primario} w-full`}>
              + Aggiungi membro dello staff
            </Link>
          ) : null}
          {staff.length > 0 && senzaResponsabile ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Nessun allenatore indicato come responsabile.
            </p>
          ) : null}
          {staff.length === 0 ? (
            <Vuoto>Nessun membro dello staff.</Vuoto>
          ) : (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {staff.map((m) => (
                <li key={m.id}>
                  <Link href={`/persone/${m.persona.id}?da=${encodeURIComponent(`/squadre/${id}?vista=staff`)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {m.persona.nome} {m.persona.cognome}
                      </span>
                      <span className="block truncate text-sm text-slate-600">{m.ruolo_staff?.nome}</span>
                    </span>
                    {m.responsabile ? <Etichetta tono="verde">Responsabile</Etichetta> : null}
                    {m.natura === "secondaria" ? <Etichetta>Collaborazione</Etichetta> : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {vista === "storico" ? (
        <section>
          {storico.length === 0 ? (
            <Vuoto>Nessuna uscita registrata.</Vuoto>
          ) : (
            <ul className="space-y-2">
              {storico.map((m) => (
                <li key={m.id}>
                  <Scheda>
                    <Link href={`/persone/${m.persona.id}?da=${encodeURIComponent(`/squadre/${id}?vista=storico`)}`} className="font-semibold">
                      {m.persona.nome} {m.persona.cognome}
                    </Link>
                    <p className="text-sm text-slate-600">
                      {m.tipo === "giocatore" ? "Giocatore" : m.ruolo_staff?.nome} · dal {data(m.data_inizio)} al{" "}
                      {data(m.data_fine)}
                    </p>
                    {m.motivo_chiusura ? <p className="text-sm text-slate-500">{m.motivo_chiusura}</p> : null}
                  </Scheda>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </>
  );
}
