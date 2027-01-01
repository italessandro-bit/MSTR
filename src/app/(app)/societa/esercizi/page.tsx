import Link from "next/link";
import { SpazioFase } from "@/components/campo-metri";
import { areaEsercizio, riassuntoEsercizio } from "@/lib/seduta";
import { ModuloAzione } from "@/components/modulo-azione";
import { Campo, Intestazione, Scelta, Vuoto } from "@/components/ui";
import { caricaCategorie, diAmbito } from "@/lib/categorie-lavoro";
import { richiediSocieta } from "@/lib/contesto";
import { COLONNE_ESERCIZIO, leggiVoce, type RigaEsercizio } from "@/lib/libreria";
import { creaEsercizio } from "../../azioni";

export default async function LibreriaEsercizi({ searchParams }: PageProps<"/societa/esercizi">) {
  const { q, categoria } = (await searchParams) as { q?: string; categoria?: string };
  const ctx = await richiediSocieta();
  const categorie = await caricaCategorie(ctx);
  let query = ctx.supabase.from("esercizio").select(COLONNE_ESERCIZIO).is("archiviato_il", null).order("titolo");
  if (q?.trim()) query = query.ilike("titolo", `%${q.trim().replace(/[%_,()]/g, " ")}%`);
  if (categoria && /^[0-9a-f-]{36}$/i.test(categoria)) query = query.eq("categoria_id", categoria);
  const { data } = await query;
  const voci = ((data ?? []) as RigaEsercizio[]).map((r) => leggiVoce(r, categorie));
  const colore = (id: string | null) => categorie.find((c) => c.id === id)?.colore ?? "#94a3b8";

  return (
    <>
      <Intestazione titolo="Libreria esercizi" sottotitolo="Esercizi da riusare negli allenamenti" indietro={{ href: "/societa", testo: "Società" }} />

      {ctx.puoGestire ? (
        <details className="mb-4 rounded-2xl border border-slate-200 bg-white">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-bold text-emerald-700">+ Nuovo esercizio</summary>
          <div className="border-t border-slate-200 p-4">
            <ModuloAzione azione={creaEsercizio} testoInvio="Crea e disegna">
              <Campo etichetta="Titolo" name="titolo" required placeholder="Es. Rondo 4 contro 2" autoComplete="off" />
              <div className="grid grid-cols-2 gap-3">
                <Scelta etichetta="Tipologia" name="categoria_id" defaultValue="">
                  <option value="">—</option>
                  {diAmbito(categorie, "esercizio")
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                </Scelta>
                <Scelta etichetta="Campo" name="formato" defaultValue="11">
                  {[11, 9, 7, 5].map((f) => (
                    <option key={f} value={f}>
                      a {f}
                    </option>
                  ))}
                </Scelta>
              </div>
            </ModuloAzione>
          </div>
        </details>
      ) : null}

      <form className="mb-3 flex gap-2">
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Cerca per titolo"
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select name="categoria" defaultValue={categoria ?? ""} className="rounded-xl border border-slate-300 bg-white px-2 py-2 text-sm">
          <option value="">Tutte le tipologie</option>
          {diAmbito(categorie, "esercizio").map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
        <button className="rounded-xl bg-slate-900 px-3 text-sm font-bold text-white">Cerca</button>
      </form>

      {voci.length === 0 ? (
        <Vuoto>
          {q || categoria
            ? "Nessun esercizio trovato."
            : "La libreria è vuota. Crea un esercizio qui, oppure salvalo dalla fase di un allenamento con «Salva nella libreria»."}
        </Vuoto>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {voci.map((v) => (
            <li key={v.id}>
              <Link href={`/societa/esercizi/${v.id}`} className="block h-full rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
                <SpazioFase misure={v.campo} esercizi={[v]} vista={areaEsercizio(v)} className="mx-auto h-28 w-full rounded-lg" />
                <p className="mt-1.5 line-clamp-2 text-sm font-bold leading-tight">{v.titolo}</p>
                <p className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                  {v.categoria ? (
                    <span className="rounded-full px-1.5 py-0.5 font-bold text-white" style={{ backgroundColor: colore(v.categoriaId) }}>
                      {v.categoria}
                    </span>
                  ) : null}
                  <span>{riassuntoEsercizio(v)}</span>
                  {v.link?.length ? <span>🔗 {v.link.length}</span> : null}
                  {v.immagini?.length ? <span>🖼 {v.immagini.length}</span> : null}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
