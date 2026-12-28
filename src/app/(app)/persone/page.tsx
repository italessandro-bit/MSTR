import Link from "next/link";
import { Intestazione, Vuoto, classiBottone } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { data } from "@/lib/formato";

export default async function Persone({ searchParams }: PageProps<"/persone">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const ctx = await richiediSocieta();

  let query = ctx.supabase
    .from("persona")
    .select("id, nome, cognome, data_nascita, appartenenza (data_fine, tipo, squadra (nome))")
    .is("archiviato_il", null)
    .order("cognome")
    .order("nome")
    .limit(200);
  if (q.length >= 2) {
    const filtro = q.replace(/[%,()]/g, " ");
    query = query.or(`nome.ilike.%${filtro}%,cognome.ilike.%${filtro}%`);
  }
  const { data: persone } = await query;

  type Riga = {
    id: string;
    nome: string;
    cognome: string;
    data_nascita: string | null;
    appartenenza: { data_fine: string | null; tipo: string; squadra: { nome: string } | null }[];
  };

  return (
    <>
      <Intestazione
        titolo="Persone"
        sottotitolo="Anagrafica della società"
        indietro={{ href: "/societa", testo: "Società" }}
        azione={
          ctx.puoGestire ? (
            <Link href="/persone/nuovo" className={classiBottone.primario}>
              + Giocatore
            </Link>
          ) : null
        }
      />
      <form className="mb-4 flex gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Cerca per nome o cognome"
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base"
        />
        <button className={classiBottone.secondario}>Cerca</button>
      </form>
      {(persone ?? []).length === 0 ? (
        <Vuoto>Nessuna persona trovata. Usa &quot;+ Giocatore&quot; per inserire il primo.</Vuoto>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {((persone ?? []) as unknown as Riga[]).map((p) => {
            const attuali = p.appartenenza.filter((a) => !a.data_fine).map((a) => a.squadra?.nome);
            return (
              <li key={p.id}>
                <Link href={`/persone/${p.id}`} className="block px-4 py-3 hover:bg-slate-50">
                  <span className="block font-semibold">
                    {p.cognome} {p.nome}
                  </span>
                  <span className="block text-sm text-slate-600">
                    {[p.data_nascita ? data(p.data_nascita) : null, attuali.length ? attuali.join(", ") : "Nessuna squadra"]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
