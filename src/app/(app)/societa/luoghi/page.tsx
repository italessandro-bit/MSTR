import Link from "next/link";
import { ModuloAzione, ModuloCompatto } from "@/components/modulo-azione";
import { Campo, Intestazione, Scelta, Vuoto } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { NOMI_TIPO_LUOGO } from "@/lib/luoghi";
import { creaLuogo, ripristinaLuogo } from "../../azioni";
import { IndirizzoMappa } from "@/components/indirizzo-mappa";

type Luogo = {
  id: string;
  nome: string;
  tipo: string;
  indirizzo: string | null;
  campo: { id: string; nome: string; archiviato_il: string | null }[];
};

export default async function Luoghi() {
  const ctx = await richiediSocieta();
  const { data } = await ctx.supabase
    .from("luogo")
    .select("id, nome, tipo, indirizzo, campo (id, nome, archiviato_il)")
    .is("archiviato_il", null)
    .order("nome");
  const luoghi = (data ?? []) as unknown as Luogo[];
  const { data: eliminati } = await ctx.supabase.from("luogo").select("id, nome").not("archiviato_il", "is", null).order("nome");

  return (
    <>
      <Intestazione
        titolo="Luoghi e campi"
        sottotitolo="Dove si allena e si gioca"
        indietro={{ href: "/societa", testo: "Società" }}
      />

      <details className="mb-4 rounded-2xl border border-slate-200 bg-white" open={luoghi.length === 0}>
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-emerald-700">
          + Nuovo luogo
        </summary>
        <div className="border-t border-slate-200 p-4">
          <ModuloAzione azione={creaLuogo} testoInvio="Crea luogo">
            <Campo etichetta="Nome" name="nome" required placeholder="Es. Centro sportivo Deledda" />
            <Scelta etichetta="Tipo" name="tipo" defaultValue="centro_sportivo">
              {Object.entries(NOMI_TIPO_LUOGO).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </Scelta>
            <IndirizzoMappa indirizzo={null} link={null} nome={null} />
          </ModuloAzione>
        </div>
      </details>

      {luoghi.length === 0 ? (
        <Vuoto>Nessun luogo. Crea il primo, poi aggiungi i suoi campi.</Vuoto>
      ) : (
        <ul className="space-y-3">
          {luoghi.map((l) => {
            const campi = l.campo.filter((c) => !c.archiviato_il).sort((a, b) => a.nome.localeCompare(b.nome));
            return (
              <li key={l.id}>
                <Link
                  href={`/societa/luoghi/${l.id}`}
                  className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-emerald-400"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-bold">{l.nome}</p>
                      <p className="text-sm text-slate-600">
                        {[NOMI_TIPO_LUOGO[l.tipo], l.indirizzo].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {campi.length} {campi.length === 1 ? "campo" : "campi"}
                    </span>
                  </div>
                  {campi.length > 0 ? (
                    <p className="mt-2 text-sm text-slate-700">{campi.map((c) => c.nome).join(" · ")}</p>
                  ) : (
                    <p className="mt-2 text-sm text-amber-700">Nessun campo: aggiungine almeno uno.</p>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {eliminati?.length ? (
        <details className="mt-5 rounded-2xl border border-slate-200 bg-white">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-slate-600">Luoghi eliminati ({eliminati.length})</summary>
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {eliminati.map((l) => (
              <li key={l.id} className="flex items-center gap-2 px-4 py-2">
                <span className="flex-1 text-sm text-slate-500 line-through">{l.nome}</span>
                <ModuloCompatto azione={ripristinaLuogo.bind(null, l.id)} testoInvio="Ripristina" tono="verde" />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
