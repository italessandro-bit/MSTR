import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeRisultato, CasaTrasferta, risultatoDaNote, titoloPartita } from "@/components/partita-ui";
import { Etichetta, Intestazione, Vuoto, classiBottone } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { uno } from "@/lib/dati";
import { oggiIso } from "@/lib/formato";

type RigaPartita = {
  id: string;
  data: string;
  ora: string | null;
  stato: string;
  note: string | null;
  partita: {
    avversario: string;
    in_casa: boolean;
    competizione: Competizione | null;
  } | null;
};
type Competizione = { id: string; nome: string; tipo: string };

const FILTRI = [
  { id: "tutte", testo: "Tutte" },
  { id: "campionato", testo: "Campionato" },
  { id: "amichevoli", testo: "Amichevoli" },
] as const;

const giorno = new Intl.DateTimeFormat("it-IT", { weekday: "short", timeZone: "UTC" });
const giornoMese = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function PartiteSquadra({ params, searchParams }: PageProps<"/squadre/[id]/partite">) {
  const { id } = await params;
  const sp = await searchParams;
  const filtro = FILTRI.find((f) => f.id === sp.tipo)?.id ?? "tutte";
  const giocate = sp.vista === "giocate";
  const gironeRichiesto = typeof sp.girone === "string" ? sp.girone : null;
  const ctx = await richiediSocieta();

  const [{ data: squadra }, { data: righe }] = await Promise.all([
    ctx.supabase.from("squadra").select("id, nome").eq("id", id).maybeSingle(),
    ctx.supabase
      .from("attivita")
      .select("id, data, ora, stato, note, partita (avversario, in_casa, competizione (id, nome, tipo))")
      .eq("squadra_id", id)
      .eq("tipo", "partita")
      .is("archiviato_il", null)
      .order("data", { ascending: true })
      .order("ora", { ascending: true }),
  ]);
  if (!squadra) notFound();

  const oggi = oggiIso();
  const tutte = ((righe ?? []) as unknown as RigaPartita[])
    .map((p) => {
      const partita = uno(p.partita as unknown) as RigaPartita["partita"];
      return partita ? { ...p, partita: { ...partita, competizione: uno(partita.competizione as unknown) as Competizione | null } } : null;
    })
    .filter((p): p is RigaPartita & { partita: NonNullable<RigaPartita["partita"]> } => Boolean(p));

  // Campionati della squadra (gironi), nell'ordine in cui si giocano
  const campionati: (Competizione & { partite: number })[] = [];
  for (const p of tutte) {
    const c = p.partita.competizione;
    if (c?.tipo !== "campionato") continue;
    const gia = campionati.find((x) => x.id === c.id);
    if (gia) gia.partite++;
    else campionati.push({ ...c, partite: 1 });
  }
  const girone =
    filtro === "campionato" && campionati.length > 1 ? campionati.find((c) => c.id === gironeRichiesto) ?? null : null;

  const perTipo = tutte.filter((p) => {
    const tipo = p.partita.competizione?.tipo ?? "amichevole";
    if (filtro === "campionato") return tipo === "campionato" && (!girone || p.partita.competizione?.id === girone.id);
    if (filtro === "amichevoli") return tipo === "amichevole";
    return true;
  });
  const giocata = (p: RigaPartita) => p.stato === "conclusa" || p.data < oggi;
  const daGiocare = perTipo.filter((p) => !giocata(p));
  const giocateElenco = perTipo.filter(giocata).reverse();
  const elenco = giocate ? giocateElenco : daGiocare;

  const link = (cambi: { tipo?: string; vista?: string; girone?: string | null }) => {
    const q = new URLSearchParams();
    const tipo = cambi.tipo ?? filtro;
    const vista = cambi.vista ?? (giocate ? "giocate" : "");
    // il girone scelto resta finché si rimane su Campionato
    const gironeId = cambi.girone !== undefined ? cambi.girone : cambi.tipo ? null : (girone?.id ?? null);
    if (tipo !== "tutte") q.set("tipo", tipo);
    if (tipo === "campionato" && gironeId) q.set("girone", gironeId);
    if (vista === "giocate") q.set("vista", "giocate");
    const s = q.toString();
    return `/squadre/${id}/partite${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <Intestazione
        titolo="Partite"
        sottotitolo={`${squadra.nome} · Stagione ${ctx.stagione.nome}`}
        azione={
          <div className="flex gap-2">
            <Link href={`/squadre/${id}/campionati`} className={classiBottone.secondario}>
              Campionati
            </Link>
            {ctx.puoGestire ? (
              <Link
                href={`/squadre/${id}/partite/nuova${girone ? `?competizione=${girone.id}` : ""}`}
                className={classiBottone.primario}
              >
                + Partita
              </Link>
            ) : null}
          </div>
        }
      />

      {/* Tipo di partita */}
      <div className="mb-2 grid grid-cols-3 rounded-xl bg-slate-200/70 p-1 text-sm font-semibold">
        {FILTRI.map((f) => (
          <Link
            key={f.id}
            replace href={link({ tipo: f.id })}
            className={`rounded-lg py-2 text-center ${filtro === f.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            {f.testo}
          </Link>
        ))}
      </div>
      {/* Campionati / gironi: si aprono solo se la squadra ne gioca più di uno */}
      {filtro === "campionato" && campionati.length > 1 ? (
        <div className="-mx-4 mb-2 overflow-x-auto px-4">
          <div className="flex w-max gap-2 pb-1 text-sm font-semibold">
            <Link
              replace href={link({ girone: null })}
              className={`rounded-lg border px-3 py-1.5 ${!girone ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-300 bg-white text-slate-700"}`}
            >
              Tutti i campionati
            </Link>
            {campionati.map((c) => (
              <Link
                key={c.id}
                replace href={link({ girone: c.id })}
                className={`max-w-[16rem] truncate rounded-lg border px-3 py-1.5 ${girone?.id === c.id ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-slate-300 bg-white text-slate-700"}`}
              >
                {c.nome}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {/* Da giocare / giocate */}
      <div className="mb-4 flex gap-2 text-sm font-semibold">
        <Link
          replace href={link({ vista: "" })}
          className={`rounded-full border px-3 py-1.5 ${!giocate ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}
        >
          Da giocare ({daGiocare.length})
        </Link>
        <Link
          replace href={link({ vista: "giocate" })}
          className={`rounded-full border px-3 py-1.5 ${giocate ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}
        >
          Giocate ({giocateElenco.length})
        </Link>
      </div>

      {elenco.length === 0 ? (
        <Vuoto>{giocate ? "Nessuna partita giocata." : "Nessuna partita da giocare."}</Vuoto>
      ) : (
        <ul className="space-y-2">
          {elenco.map((p, i) => {
            const d = new Date(`${p.data}T00:00:00Z`);
            const ris = risultatoDaNote(p.note, p.partita.in_casa);
            const giornata = p.note?.match(/Giornata (\d+)/)?.[1];
            const prossima = !giocate && i === 0;
            return (
              <li key={p.id}>
                <Link
                  href={`/partite/${p.id}`}
                  className={`flex items-center gap-3 rounded-2xl border bg-white px-3 py-3 shadow-sm active:scale-[0.99] ${
                    prossima ? "border-emerald-500 ring-1 ring-emerald-500" : "border-slate-200"
                  } ${p.stato === "annullata" ? "opacity-50" : ""}`}
                >
                  <CasaTrasferta inCasa={p.partita.in_casa} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">
                      {titoloPartita(ctx.societa.nome, p.partita.avversario, p.partita.in_casa)}
                    </span>
                    <span className="block truncate text-xs text-slate-600">
                      <span className="capitalize">{giorno.format(d)}</span> {giornoMese.format(d)}
                      {p.ora ? ` · ${p.ora.slice(0, 5)}` : ""}
                      {girone ? "" : ` · ${p.partita.competizione?.nome ?? "Amichevole"}`}
                      {giornata ? ` · G${giornata}` : ""}
                    </span>
                  </span>
                  {ris ? <BadgeRisultato r={ris} /> : null}
                  {p.stato === "annullata" ? <Etichetta tono="ambra">Annullata</Etichetta> : null}
                  {p.stato === "in_corso" ? <Etichetta tono="verde">In corso</Etichetta> : null}
                  {prossima ? <Etichetta tono="verde">Prossima</Etichetta> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
