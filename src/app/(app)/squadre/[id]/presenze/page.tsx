import Link from "next/link";
import { notFound } from "next/navigation";
import { ModuloAzione } from "@/components/modulo-azione";
import { AreaTesto, Campo, Intestazione, Scelta } from "@/components/ui";
import {
  MOTIVI,
  SEGNALATA_DA,
  lunediDi,
  spostaGiorni,
  tabellaMancante,
  type Assenza,
} from "@/lib/assenze";
import { richiediSocieta } from "@/lib/contesto";
import { data as dataBreve, oggiIso } from "@/lib/formato";
import { segnaAssenza, togliAssenza } from "../../../azioni";
import { nomiStaff } from "@/lib/preparatori-staff";

const GIORNI = 14;
const iniziale = ["L", "M", "M", "G", "V", "S", "D"];
const meseBreve = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });
const giornoLungo = new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

type Riga = {
  id: string;
  tipo: "giocatore" | "staff";
  numero_maglia: number | null;
  responsabile: boolean;
  data_inizio: string;
  data_fine: string | null;
  persona: { id: string; nome: string; cognome: string };
  ruolo_staff: { nome: string; ordine: number; preparatore: string | null } | null;
};

type Persona = {
  id: string;
  nome: string;
  cognome: string;
  tipo: "giocatore" | "staff";
  maglia: number | null;
  ruolo: string | null;
  preparatore: boolean;
  ordine: number;
  periodi: { dal: string; al: string | null }[];
};

export default async function Presenze({ params, searchParams }: PageProps<"/squadre/[id]/presenze">) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await richiediSocieta();
  const oggi = oggiIso();
  const valida = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const inizio = lunediDi(valida(sp.dal) ?? oggi);
  const fine = spostaGiorni(inizio, GIORNI - 1);
  const giorni = Array.from({ length: GIORNI }, (_, i) => spostaGiorni(inizio, i));
  const personaScelta = typeof sp.persona === "string" ? sp.persona : null;
  const giornoScelto = valida(sp.giorno);

  const [{ data: squadra }, { data: righe }, { data: attivita }] = await Promise.all([
    ctx.supabase.from("squadra").select("id, nome").eq("id", id).maybeSingle(),
    ctx.supabase
      .from("appartenenza")
      .select("id, tipo, numero_maglia, responsabile, data_inizio, data_fine, persona (id, nome, cognome), ruolo_staff (nome, ordine, preparatore)")
      .eq("squadra_id", id)
      .is("archiviato_il", null)
      .lte("data_inizio", fine)
      .or(`data_fine.is.null,data_fine.gte.${inizio}`),
    ctx.supabase
      .from("attivita")
      .select("id, tipo, data, ora, stato, partita (avversario, in_casa)")
      .eq("squadra_id", id)
      .is("archiviato_il", null)
      .neq("stato", "annullata")
      .gte("data", inizio)
      .lte("data", fine)
      .order("ora", { ascending: true }),
  ]);
  if (!squadra) notFound();

  // Una riga per persona, anche con più periodi nella squadra
  const persone = new Map<string, Persona>();
  for (const r of (righe ?? []) as unknown as Riga[]) {
    const p = persone.get(r.persona.id);
    const periodo = { dal: r.data_inizio, al: r.data_fine };
    if (p) {
      p.periodi.push(periodo);
      continue;
    }
    persone.set(r.persona.id, {
      id: r.persona.id,
      nome: r.persona.nome,
      cognome: r.persona.cognome,
      tipo: r.tipo,
      maglia: r.numero_maglia,
      ruolo: r.ruolo_staff?.nome ?? null,
      preparatore: Boolean(r.ruolo_staff?.preparatore),
      ordine: r.tipo === "staff" ? (r.responsabile ? -1 : (r.ruolo_staff?.ordine ?? 99)) : 0,
      periodi: [periodo],
    });
  }
  const ordinaNome = (a: Persona, b: Persona) => a.cognome.localeCompare(b.cognome) || a.nome.localeCompare(b.nome);
  const giocatori = [...persone.values()].filter((p) => p.tipo === "giocatore").sort(ordinaNome);
  const mister = [...persone.values()]
    .filter((p) => p.tipo === "staff")
    .sort((a, b) => a.ordine - b.ordine || ordinaNome(a, b));
  const inSquadra = (p: Persona, g: string) => p.periodi.some((x) => x.dal <= g && (!x.al || x.al >= g));

  // Assenze di chi compare nella griglia
  const ids = [...persone.keys()];
  const { data: assenzeLette, error: erroreAssenze } = ids.length
    ? await ctx.supabase
        .from("assenza")
        .select("id, persona_id, data_inizio, data_fine, motivo, segnalata_da, note")
        .in("persona_id", ids)
        .is("archiviato_il", null)
        .lte("data_inizio", fine)
        .gte("data_fine", inizio)
    : { data: [], error: null };
  const mancaTabella = tabellaMancante(erroreAssenze);
  const assenze = (assenzeLette ?? []) as Assenza[];
  const assenzaDel = (personaId: string, g: string) =>
    assenze.find((a) => a.persona_id === personaId && a.data_inizio <= g && a.data_fine >= g);

  type Att = { id: string; tipo: string; data: string; ora: string | null; partita: { avversario: string; in_casa: boolean } | null };
  const attDelGiorno = (g: string) => ((attivita ?? []) as unknown as Att[]).filter((a) => a.data === g);

  const link = (cambi: { dal?: string; persona?: string | null; giorno?: string | null }) => {
    const q = new URLSearchParams();
    const dal = cambi.dal ?? inizio;
    if (dal !== lunediDi(oggi)) q.set("dal", dal);
    const persona = cambi.persona !== undefined ? cambi.persona : personaScelta;
    if (persona) q.set("persona", persona);
    if (persona && cambi.giorno) q.set("giorno", cambi.giorno);
    const s = q.toString();
    return `/squadre/${id}/presenze${s ? `?${s}` : ""}`;
  };

  const scelta = personaScelta ? persone.get(personaScelta) ?? null : null;
  // Assenze recenti e future della persona scelta (non solo quelle della griglia)
  const { data: sue } =
    scelta && !mancaTabella
      ? await ctx.supabase
          .from("assenza")
          .select("id, persona_id, data_inizio, data_fine, motivo, segnalata_da, note, sostituto_nome, sostituto:persona!assenza_sostituto_id_societa_id_fkey (nome, cognome)")
          .eq("persona_id", scelta.id)
          .is("archiviato_il", null)
          .gte("data_fine", spostaGiorni(oggi, -30))
          .order("data_inizio", { ascending: true })
      : { data: [] };
  const staffSocieta = scelta?.preparatore && ctx.puoGestire ? (await nomiStaff(ctx.supabase)).filter((x) => x.id !== scelta.id) : [];

  return (
    <>
      <Intestazione
        titolo="Presenze"
        sottotitolo={`${squadra.nome} · Assenze preavvisate`}
        indietro={{ href: `/squadre/${id}`, testo: squadra.nome }}
      />

      {mancaTabella ? (
        <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Per segnare le assenze va prima eseguita su Supabase la migrazione <b>0008_assenze.sql</b>.
        </p>
      ) : null}

      {/* Navigazione tra le settimane */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <Link replace href={link({ dal: spostaGiorni(inizio, -7) })} scroll={false} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold">
          ‹
        </Link>
        <div className="text-center">
          <p className="text-sm font-bold">
            {meseBreve.format(new Date(`${inizio}T00:00:00Z`))} – {meseBreve.format(new Date(`${fine}T00:00:00Z`))}
          </p>
          {inizio !== lunediDi(oggi) ? (
            <Link replace href={link({ dal: lunediDi(oggi) })} scroll={false} className="text-xs font-semibold text-emerald-700">
              Torna a oggi
            </Link>
          ) : (
            <p className="text-xs text-slate-500">Questa settimana e la prossima</p>
          )}
        </div>
        <Link replace href={link({ dal: spostaGiorni(inizio, 7) })} scroll={false} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold">
          ›
        </Link>
      </div>

      {persone.size === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-600">
          Nessun ragazzo in squadra in queste settimane.
        </p>
      ) : (
        <div className="-mx-4 overflow-x-auto border-y border-slate-200 bg-white sm:mx-0 sm:rounded-2xl sm:border">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 min-w-32 border-b border-r border-slate-200 bg-white px-3 py-1 text-left text-xs font-semibold text-slate-500">
                  {giocatori.length} ragazzi
                </th>
                {giorni.map((g, i) => {
                  const atts = attDelGiorno(g);
                  const partita = atts.find((a) => a.tipo === "partita");
                  const allenamento = atts.find((a) => a.tipo === "allenamento");
                  return (
                    <th
                      key={g}
                      className={`border-b border-slate-200 px-0 py-1 text-center font-normal ${i % 7 === 0 && i > 0 ? "border-l-2 border-l-slate-300" : ""} ${coloreColonna(atts)}`}
                    >
                      <Link
                        href={partita ? `/partite/${partita.id}` : allenamento ? `/allenamenti/${allenamento.id}` : "#"}
                        className={`mx-auto flex w-10 flex-col items-center leading-tight ${atts.length === 0 ? "pointer-events-none" : ""}`}
                        title={atts.map(descrivi).join(" · ") || undefined}
                      >
                        <span className={`text-[10px] font-bold ${g === oggi ? "text-emerald-700" : "text-slate-500"}`}>
                          {iniziale[i % 7]}
                        </span>
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${g === oggi ? "bg-emerald-700 text-white" : "text-slate-800"}`}
                        >
                          {Number(g.slice(8))}
                        </span>
                        <span className="flex h-5 items-center">
                          {partita ? <IconaPartita /> : allenamento ? <IconaAllenamento /> : null}
                        </span>
                      </Link>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {giocatori.map((p) => (
                rigaPersona(p)
              ))}
              {rigaConteggio("Disponibili", giocatori)}
              {mister.length > 0 ? (
                <tr>
                  <td
                    colSpan={GIORNI + 1}
                    className="border-b border-slate-200 bg-slate-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-slate-500"
                  >
                    <span className="sticky left-3">Mister e staff</span>
                  </td>
                </tr>
              ) : null}
              {mister.map((p) => (
                rigaPersona(p)
              ))}
              {mister.length > 0 ? rigaConteggio("Presenti", mister) : null}
            </tbody>
          </table>
        </div>
      )}

      {/* Legenda */}
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-slate-600">
        <span className="flex items-center gap-1">
          <IconaAllenamento /> Allenamento
        </span>
        <span className="flex items-center gap-1">
          <IconaPartita /> Partita
        </span>
        {Object.values(MOTIVI).map((m) => (
          <span key={m.sigla} className="flex items-center gap-1">
            <span className={`flex h-4 w-4 items-center justify-center rounded text-[10px] font-bold ${m.classi}`}>{m.sigla}</span>
            {m.testo}
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">Tocca un nome o una casella per segnare un&apos;assenza.</p>

      {scelta ? (
        pannello(scelta, giornoScelto ?? (oggi >= inizio && oggi <= fine ? oggi : inizio))
      ) : null}
    </>
  );

  // Numero di persone in squadra e non assenti, nei giorni con attività
  function rigaConteggio(titolo: string, gruppo: Persona[]) {
    return (
      <tr>
        <td className="sticky left-0 z-10 border-b border-r border-t-2 border-slate-200 border-t-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600">
          {titolo}
        </td>
        {giorni.map((g, i) => {
          const atts = attDelGiorno(g);
          const inRosa = gruppo.filter((p) => inSquadra(p, g));
          const disp = inRosa.filter((p) => !assenzaDel(p.id, g)).length;
          return (
            <td
              key={g}
              className={`border-b border-t-2 border-slate-200 border-t-slate-300 bg-slate-50 text-center text-xs font-bold tabular-nums ${i % 7 === 0 && i > 0 ? "border-l-2 border-l-slate-300" : ""} ${disp < inRosa.length ? "text-amber-700" : "text-slate-800"}`}
            >
              {atts.length ? disp : ""}
            </td>
          );
        })}
      </tr>
    );
  }

  function rigaPersona(p: Persona) {
    const attiva = p.id === personaScelta;
    return (
      <tr key={p.id}>
        <th
          scope="row"
          className={`sticky left-0 z-10 max-w-40 border-b border-r border-slate-200 px-0 text-left font-normal ${attiva ? "bg-emerald-50" : "bg-white"}`}
        >
          <Link replace href={link({ persona: p.id, giorno: null })} scroll={false} className="flex items-center gap-1.5 px-3 py-1.5">
            <span className="w-5 shrink-0 text-right text-xs font-bold tabular-nums text-slate-400">
              {p.tipo === "giocatore" ? (p.maglia ?? "") : ""}
            </span>
            <span className="min-w-0 truncate">
              <span className="font-semibold">{p.cognome}</span> {p.nome.charAt(0)}.
              {p.ruolo ? <span className="block truncate text-[11px] text-slate-500">{p.ruolo}</span> : null}
            </span>
          </Link>
        </th>
        {giorni.map((g, i) => {
          const dentro = inSquadra(p, g);
          const a = dentro ? assenzaDel(p.id, g) : undefined;
          const atts = attDelGiorno(g);
          const m = a ? MOTIVI[a.motivo] : null;
          return (
            <td
              key={g}
              className={`h-10 border-b border-slate-100 p-0.5 text-center ${i % 7 === 0 && i > 0 ? "border-l-2 border-l-slate-300" : ""} ${dentro ? coloreColonna(atts) : "bg-slate-100"}`}
            >
              {dentro ? (
                <Link
                  replace href={link({ persona: p.id, giorno: g })}
                  scroll={false}
                  title={a ? `${MOTIVI[a.motivo].testo}${a.note ? ` – ${a.note}` : ""}` : undefined}
                  className={`mx-auto flex h-8 w-9 items-center justify-center rounded-md text-xs font-bold ${m ? m.classi : ""}`}
                >
                  {m ? m.sigla : atts.length ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/60" /> : null}
                </Link>
              ) : (
                <span className="text-slate-300">·</span>
              )}
            </td>
          );
        })}
      </tr>
    );
  }

  function pannello(p: Persona, giorno: string) {
    const chiudi = link({ persona: null });
    const puoGestire = ctx.puoGestire && !mancaTabella;
    const elenco = (sue ?? []) as unknown as (Assenza & { sostituto_nome: string | null; sostituto: { nome: string; cognome: string } | null })[];
    const delGiorno = attDelGiorno(giorno);

    return (
      <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center">
        <Link replace href={chiudi} scroll={false} aria-label="Chiudi" className="absolute inset-0 bg-slate-900/40" />
        <div
          className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-4 shadow-xl sm:rounded-3xl"
          style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <p className="text-lg font-bold">
                {p.cognome} {p.nome}
              </p>
              <p className="text-sm text-slate-600">
                {p.tipo === "giocatore" ? (p.maglia !== null ? `Maglia ${p.maglia}` : "Giocatore") : (p.ruolo ?? "Staff")}
              </p>
            </div>
            <Link replace href={chiudi} scroll={false} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-semibold text-slate-700">
              Chiudi
            </Link>
          </div>

          <h2 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Assenze segnate</h2>
          {elenco.length === 0 ? (
            <p className="mb-4 text-sm text-slate-500">Nessuna assenza segnata.</p>
          ) : (
            <ul className="mb-4 space-y-2">
              {elenco.map((a) => {
                const m = MOTIVI[a.motivo];
                return (
                  <li key={a.id} className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-2.5">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold ${m.classi}`}>
                      {m.sigla}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">
                        {m.testo}
                        <span className="font-normal text-slate-600">
                          {" · "}
                          {a.data_inizio === a.data_fine
                            ? giornoLungo.format(new Date(`${a.data_inizio}T00:00:00Z`))
                            : `${dataBreve(a.data_inizio)} → ${dataBreve(a.data_fine)}`}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">Avvisato da: {SEGNALATA_DA[a.segnalata_da]}</p>
                      {a.sostituto || a.sostituto_nome ? (
                        <p className="text-xs font-semibold text-slate-700">
                          Sostituito da {a.sostituto ? `${a.sostituto.cognome} ${a.sostituto.nome}` : a.sostituto_nome}
                        </p>
                      ) : null}
                      {a.note ? <p className="mt-0.5 text-sm text-slate-700">{a.note}</p> : null}
                    </div>
                    {puoGestire ? (
                      <ModuloAzione azione={togliAssenza.bind(null, a.id)} testoInvio="Togli" variante="secondario" className="w-20 shrink-0">
                        {null}
                      </ModuloAzione>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          {puoGestire ? (
            <>
              <h2 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Nuova assenza</h2>
              {delGiorno.length ? (
                <p className="mb-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  {giornoLungo.format(new Date(`${giorno}T00:00:00Z`))}: {delGiorno.map(descrivi).join(" · ")}
                </p>
              ) : null}
              <ModuloAzione key={`${p.id}-${giorno}`} azione={segnaAssenza.bind(null, p.id)} testoInvio="Segna assenza">
                <div className="grid grid-cols-2 gap-3">
                  <Campo etichetta="Dal" name="data_inizio" type="date" required defaultValue={giorno} />
                  <Campo etichetta="Al" name="data_fine" type="date" required defaultValue={giorno} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Scelta etichetta="Motivo" name="motivo" defaultValue="malattia">
                    {Object.entries(MOTIVI).map(([k, m]) => (
                      <option key={k} value={k}>
                        {m.testo}
                      </option>
                    ))}
                  </Scelta>
                  <Scelta etichetta="Avvisato da" name="segnalata_da" defaultValue={p.tipo === "giocatore" ? "famiglia" : "staff"}>
                    {Object.entries(SEGNALATA_DA).map(([k, t]) => (
                      <option key={k} value={k}>
                        {t}
                      </option>
                    ))}
                  </Scelta>
                </div>
                {p.preparatore ? (
                  <fieldset className="rounded-xl border border-slate-200 p-3">
                    <legend className="px-1 text-sm font-medium text-slate-700">Chi lo sostituisce (facoltativo)</legend>
                    <Scelta etichetta="Dallo staff" name="sostituto_id" defaultValue="">
                      <option value="">Nessuno / scrivo il nome</option>
                      {staffSocieta.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.nome}
                        </option>
                      ))}
                    </Scelta>
                    <Campo etichetta="Oppure il nome" name="sostituto_nome" placeholder="Es. Mario Bianchi" />
                  </fieldset>
                ) : null}
                <AreaTesto etichetta="Note" name="note" rows={2} placeholder="Es. febbre, rientra lunedì" />
              </ModuloAzione>
            </>
          ) : null}
        </div>
      </div>
    );
  }
}

function descrivi(a: { tipo: string; ora: string | null; partita: { avversario: string; in_casa: boolean } | null }) {
  const ora = a.ora ? ` ${a.ora.slice(0, 5)}` : "";
  if (a.tipo === "partita" && a.partita) return `Partita${ora} vs ${a.partita.avversario}`;
  return a.tipo === "allenamento" ? `Allenamento${ora}` : `Evento${ora}`;
}

function coloreColonna(atts: { tipo: string }[]) {
  if (atts.some((a) => a.tipo === "partita")) return "bg-sky-50";
  if (atts.some((a) => a.tipo === "allenamento")) return "bg-emerald-50/70";
  return "";
}

function IconaAllenamento() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 text-emerald-700" fill="none" stroke="currentColor" strokeWidth="2.2" aria-label="Allenamento">
      <path d="M10 3h4l4.5 15h-13Z" strokeLinejoin="round" />
      <path d="M7.6 11h8.8" />
      <path d="M3 21h18" strokeLinecap="round" />
    </svg>
  );
}

function IconaPartita() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 text-sky-700" fill="none" stroke="currentColor" strokeWidth="2.2" aria-label="Partita">
      <circle cx="12" cy="12" r="9" />
      <path d="m12 7.5 4 2.9-1.5 4.6h-5L8 10.4Z" strokeLinejoin="round" />
    </svg>
  );
}
