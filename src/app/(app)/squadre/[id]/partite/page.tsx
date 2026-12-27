import Link from "next/link";
import { notFound } from "next/navigation";
import { Etichetta, Intestazione, Vuoto, classiBottone } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { uno } from "@/lib/dati";
import { data, oggiIso } from "@/lib/formato";

type RigaPartita = {
  id: string;
  data: string;
  ora: string | null;
  stato: string;
  partita: { avversario: string; in_casa: boolean; competizione: { nome: string } | null } | null;
};

const STATI: Record<string, { testo: string; tono: "neutro" | "verde" | "ambra" }> = {
  in_corso: { testo: "In corso", tono: "verde" },
  conclusa: { testo: "Conclusa", tono: "neutro" },
  annullata: { testo: "Annullata", tono: "ambra" },
};

export default async function PartiteSquadra({ params }: PageProps<"/squadre/[id]/partite">) {
  const { id } = await params;
  const ctx = await richiediSocieta();

  const [{ data: squadra }, { data: righe }] = await Promise.all([
    ctx.supabase.from("squadra").select("id, nome").eq("id", id).maybeSingle(),
    ctx.supabase
      .from("attivita")
      .select("id, data, ora, stato, partita (avversario, in_casa, competizione (nome))")
      .eq("squadra_id", id)
      .eq("tipo", "partita")
      .is("archiviato_il", null)
      .order("data", { ascending: true }),
  ]);
  if (!squadra) notFound();

  const oggi = oggiIso();
  const tutte = ((righe ?? []) as unknown as RigaPartita[]).map((p) => ({
    ...p,
    partita: uno(p.partita as unknown) as RigaPartita["partita"],
  }));
  const prossime = tutte.filter((p) => p.data >= oggi && p.stato !== "conclusa");
  const giocate = tutte.filter((p) => p.data < oggi || p.stato === "conclusa").reverse();

  const elenco = (righe: RigaPartita[], titolo: string) =>
    righe.length === 0 ? null : (
      <div>
        <h2 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">{titolo}</h2>
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {righe.map((p) => (
            <li key={p.id}>
              <Link href={`/partite/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                <span className="w-14 shrink-0 text-center">
                  <span className="block text-sm font-bold">{data(p.data).slice(0, 5)}</span>
                  <span className="block text-xs text-slate-500">{p.ora ? p.ora.slice(0, 5) : ""}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {p.partita?.in_casa ? "vs" : "@"} {p.partita?.avversario}
                  </span>
                  <span className="block truncate text-sm text-slate-600">
                    {p.partita?.competizione?.nome ?? "Amichevole"}
                  </span>
                </span>
                {STATI[p.stato] ? <Etichetta tono={STATI[p.stato].tono}>{STATI[p.stato].testo}</Etichetta> : null}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );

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
      {tutte.length === 0 ? (
        <Vuoto>Nessuna partita in calendario.</Vuoto>
      ) : (
        <div className="space-y-4">
          {elenco(prossime, "Prossime")}
          {elenco(giocate, "Giocate")}
        </div>
      )}
    </>
  );
}
