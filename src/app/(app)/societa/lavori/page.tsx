import { ModuloAzione, ModuloCompatto } from "@/components/modulo-azione";
import { Intestazione } from "@/components/ui";
import { caricaCategorie } from "@/lib/categorie-lavoro";
import { richiediSocieta } from "@/lib/contesto";
import { aggiungiCategoria, archiviaCategoria, modificaCategoria, spostaSuCategoria } from "../../azioni";

const campo =
  "block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-emerald-600 focus:outline-none";

// Anagrafica delle categorie dei lavori (fasi della seduta di allenamento)
export default async function CategorieLavori() {
  const ctx = await richiediSocieta();
  const categorie = await caricaCategorie(ctx);
  const attive = categorie.filter((c) => !c.archiviata);
  const tolte = categorie.filter((c) => c.archiviata);
  const puo = ctx.puoGestire;

  return (
    <>
      <Intestazione titolo="Categorie dei lavori" sottotitolo="Per classificare le fasi degli allenamenti" indietro={{ href: "/societa", testo: "Società" }} />
      <p className="mb-4 text-sm text-slate-600">
        Ogni fase di una seduta ha una categoria, con il suo colore: così si vede a colpo d&apos;occhio come è fatto
        l&apos;allenamento. Togliendo una categoria, le sedute che la usano la mostrano ancora.
      </p>

      <ul className="mb-5 space-y-2">
        {attive.map((c, i) => (
          <li key={c.id} className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5">
            {puo ? (
              <>
                <ModuloCompatto azione={modificaCategoria.bind(null, c.id)} testoInvio="✓" titolo="Salva" className="min-w-0 flex-1">
                  <input type="color" name="colore" defaultValue={c.colore} className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5" aria-label="Colore" />
                  <input name="nome" defaultValue={c.nome} className={campo} aria-label="Nome" />
                </ModuloCompatto>
                {i > 0 ? <ModuloCompatto azione={spostaSuCategoria.bind(null, c.id)} testoInvio="↑" titolo="Sposta su" /> : null}
                <ModuloCompatto azione={archiviaCategoria.bind(null, c.id, true)} testoInvio="✕" titolo="Togli" tono="rosso" />
              </>
            ) : (
              <>
                <span className="h-4 w-4 rounded-full" style={{ backgroundColor: c.colore }} />
                <span className="font-semibold">{c.nome}</span>
              </>
            )}
          </li>
        ))}
      </ul>

      {puo ? (
        <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-bold">Nuova categoria</h2>
          <ModuloAzione azione={aggiungiCategoria} testoInvio="Aggiungi">
            <div className="flex gap-2">
              <input type="color" name="colore" defaultValue="#0ea5e9" className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5" aria-label="Colore" />
              <input name="nome" required placeholder="Es. Palle inattive" className={`${campo} py-2`} aria-label="Nome" />
            </div>
          </ModuloAzione>
        </section>
      ) : null}

      {puo && tolte.length ? (
        <details className="rounded-2xl border border-slate-200 bg-white">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-slate-600">Tolte ({tolte.length})</summary>
          <ul className="space-y-1 border-t border-slate-200 p-3">
            {tolte.map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-sm">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.colore }} />
                <span className="flex-1 text-slate-500">{c.nome}</span>
                <ModuloCompatto azione={archiviaCategoria.bind(null, c.id, false)} testoInvio="Ripristina" tono="verde" />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
