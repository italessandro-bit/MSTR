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
    competizione: { nome: string; tipo: string } | null;
  } | null;
};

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
  const ctx = await richiediSocieta();

  const [{ data: squadra }, { data: righe }] = await Promise.all([
    ctx.supabase.from("squadra").select("id, nome").eq("id", id).maybeSingle(),
    ctx.supabase
      .from("attivita")
      .select("id, data, ora, stato, note, partita (avversario, in_casa, competizione (nome, tipo))")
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
      return partita ? { ...p, partita: { ...partita, competizione: uno(partita.competizione as unknown) as { nome: string; tipo: string } | null } } : null;
    })
    .filter((p): p is RigaPartita & { partita: NonNullable<RigaPartita["partita"]> } => Boolean(p));

  const perTipo = tutte.filter((p) => {
    const tipo = p.partita.competizione?.tipo ?? "amichevole";
    if (filtro === "campionato") return tipo === "campionato";
    if (filtro === "amichevoli") return tipo === "amichevole";
    return true;
  });
  const giocata = (p: RigaPartita) => p.stato === "conclusa" || p.data < oggi;
  const daGiocare = perTipo.filter((p) => !giocata(p));
  const giocateElenco = perTipo.filter(giocata).reverse();
  const elenco = giocate ? giocateElenco : daGiocare;

  const link = (cambi: { tipo?: string; vista?: string }) => {
    const q = new URLSearchParams();
    const tipo = cambi.tipo ?? filtro;
    const vista = cambi.vista ?? (giocate ? "giocate" : "");
    if (tipo !== "tutte") q.set("tipo", tipo);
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
          ctx.puoGestire ? (
            <Link href={`/squadre/${id}/partite/nuova`} className={classiBottone.primario}>
              + Partita
            </Link>
          ) : null
        }
      />

      {/* Tipo di partita */}
      <div className="mb-2 grid grid-cols-3 rounded-xl bg-slate-200/70 p-1 text-sm font-semibold">
        {FILTRI.map((f) => (
          <Link
            key={f.id}
            href={link({ tipo: f.id })}
            className={`rounded-lg py-2 text-center ${filtro === f.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            {f.testo}
          </Link>
        ))}
      </div>
      {/* Da giocare / giocate */}
      <div className="mb-4 flex gap-2 text-sm font-semibold">
        <Link
          href={link({ vista: "" })}
          className={`rounded-full border px-3 py-1.5 ${!giocate ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}
        >
          Da giocare ({daGiocare.length})
        </Link>
        <Link
          href={link({ vista: "giocate" })}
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
                      {" · "}
                      {p.partita.competizione?.nome ?? "Amichevole"}
                      {giornata ? ` · G${giornata}` : ""}
                    </span>
                  </span>
                  {ris ? <BadgeRisultato r={ris} /> : null}
                  {p.stato === "annullata" ? <Etichetta tono="avviso">Annullata</Etichetta> : null}
                  {p.stato === "in_corso" ? <Etichetta tono="accento">In corso</Etichetta> : null}
                  {prossima ? <Etichetta tono="accento">Prossima</Etichetta> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
