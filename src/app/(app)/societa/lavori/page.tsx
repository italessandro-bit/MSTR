import { ModuloAzione, ModuloCompatto } from "@/components/modulo-azione";
import { Intestazione } from "@/components/ui";
import { caricaCategorie, GRUPPI_ASPETTO, type Ambito, type Categoria, type GruppoAspetto } from "@/lib/categorie-lavoro";
import { richiediSocieta } from "@/lib/contesto";
import { IconaLavoro } from "@/components/icona-lavoro";
import { SceltaIcona } from "@/components/scelta-icona";
import { aggiungiCategoria, archiviaCategoria, modificaCategoria, spostaSuCategoria } from "../../azioni";

const campo =
  "block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-emerald-600 focus:outline-none";

const SEZIONI: { ambito: Ambito; titolo: string; testo: string; esempio: string }[] = [
  {
    ambito: "fase",
    titolo: "Tipi di fase",
    testo: "Ogni allenamento è fatto di fasi: il tipo è il nome della fase e la sua icona si vede nella seduta.",
    esempio: "Es. Riscaldamento",
  },
  {
    ambito: "esercizio",
    titolo: "Tipologie di esercizio",
    testo: "Di che tipo è ogni esercizio che si fa dentro una fase.",
    esempio: "Es. Rondo",
  },
  {
    ambito: "aspetto",
    titolo: "Aspetti su cui si lavora",
    testo: "In ogni esercizio si scelgono gli aspetti tecnici, tattici, fisici e di tecnica del portiere allenati.",
    esempio: "Es. Tiro al volo",
  },
];

// Le liste della società per programmare gli allenamenti
export default async function ListeLavori() {
  const ctx = await richiediSocieta();
  const categorie = await caricaCategorie(ctx);
  const puo = ctx.puoGestire;
  // Ogni icona una volta sola: quelle dei gruppi di aspetti e delle voci attive
  const usate: Record<string, string> = Object.fromEntries([
    ...GRUPPI_ASPETTO.map((g) => [g.icona, `aspetti ${g.nome.toLowerCase()}`]),
    ...categorie.filter((c) => !c.archiviata && c.icona).map((c) => [c.icona as string, c.nome]),
  ]);

  function Elenco({ voci, conColore }: { voci: Categoria[]; conColore: boolean }) {
    const attive = voci.filter((c) => !c.archiviata);
    return (
      <ul className="space-y-1.5">
        {attive.map((c, i) => (
          <li key={c.id} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2">
            {puo ? (
              <>
                <ModuloCompatto azione={modificaCategoria.bind(null, c.id)} testoInvio="✓" titolo="Salva" className="min-w-0 flex-1">
                  <SceltaIcona iniziale={c.icona} usate={usate} />
                  {conColore ? (
                    <input type="color" name="colore" defaultValue={c.colore} className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5" aria-label="Colore" />
                  ) : (
                    <input type="hidden" name="colore" value={c.colore} />
                  )}
                  <input name="nome" defaultValue={c.nome} className={campo} aria-label="Nome" />
                </ModuloCompatto>
                {i > 0 ? <ModuloCompatto azione={spostaSuCategoria.bind(null, c.id)} testoInvio="↑" titolo="Sposta su" /> : null}
                <ModuloCompatto azione={archiviaCategoria.bind(null, c.id, true)} testoInvio="✕" titolo="Togli" tono="rosso" />
              </>
            ) : (
              <>
                <IconaLavoro icona={c.icona} className="h-4 w-4" />
                <span className="font-semibold">{c.nome}</span>
              </>
            )}
          </li>
        ))}
      </ul>
    );
  }

  function Aggiungi({ ambito, gruppo, esempio, conColore }: { ambito: Ambito; gruppo?: GruppoAspetto; esempio: string; conColore: boolean }) {
    if (!puo) return null;
    return (
      <ModuloAzione azione={aggiungiCategoria} testoInvio="Aggiungi">
        <input type="hidden" name="ambito" value={ambito} />
        {gruppo ? <input type="hidden" name="gruppo" value={gruppo} /> : null}
        <div className="flex gap-2">
          <SceltaIcona iniziale={null} usate={usate} />
          {conColore ? (
            <input type="color" name="colore" defaultValue="#0ea5e9" className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5" aria-label="Colore" />
          ) : null}
          <input name="nome" required placeholder={esempio} className={`${campo} py-2`} aria-label="Nome" />
        </div>
      </ModuloAzione>
    );
  }

  const tolte = categorie.filter((c) => c.archiviata);

  return (
    <>
      <Intestazione titolo="Fasi, esercizi e aspetti" sottotitolo="Le liste per programmare gli allenamenti" indietro={{ href: "/societa", testo: "Società" }} />
      <p className="mb-4 text-sm text-slate-600">
        Le voci di partenza seguono la metodologia del Settore Giovanile e Scolastico FIGC. Si possono rinominare, riordinare, togliere e
        aggiungere: togliendo una voce, gli allenamenti che la usano la mostrano ancora.
      </p>

      <div className="space-y-4">
        {SEZIONI.map((s) => (
          <details key={s.ambito} className="rounded-2xl border border-slate-200 bg-slate-50" open={s.ambito === "fase"}>
            <summary className="cursor-pointer list-none p-4">
              <span className="block text-lg font-bold">{s.titolo}</span>
              <span className="block text-sm text-slate-600">{s.testo}</span>
            </summary>
            <div className="space-y-3 border-t border-slate-200 p-3">
              {s.ambito === "aspetto" ? (
                GRUPPI_ASPETTO.map((g) => (
                  <div key={g.id} className="space-y-2">
                    <h3 className="flex items-center gap-1.5 font-bold">
                      <IconaLavoro icona={g.icona} className="h-4 w-4" />
                      {g.nome}
                    </h3>
                    <Elenco voci={categorie.filter((c) => c.ambito === "aspetto" && c.gruppo === g.id)} conColore={false} />
                    <Aggiungi ambito="aspetto" gruppo={g.id} esempio={s.esempio} conColore={false} />
                  </div>
                ))
              ) : (
                <>
                  <Elenco voci={categorie.filter((c) => c.ambito === s.ambito)} conColore={s.ambito === "esercizio"} />
                  <Aggiungi ambito={s.ambito} esempio={s.esempio} conColore={s.ambito === "esercizio"} />
                </>
              )}
            </div>
          </details>
        ))}
      </div>

      {puo && tolte.length ? (
        <details className="mt-4 rounded-2xl border border-slate-200 bg-white">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-slate-600">Tolte ({tolte.length})</summary>
          <ul className="space-y-1 border-t border-slate-200 p-3">
            {tolte.map((c) => (
              <li key={c.id} className="flex items-center gap-2 text-sm">
                <IconaLavoro icona={c.icona} className="h-4 w-4 text-slate-500" />
                <span className="flex-1 text-slate-500">
                  {c.nome} <span className="text-xs">· {SEZIONI.find((s) => s.ambito === c.ambito)?.titolo}</span>
                </span>
                <ModuloCompatto azione={archiviaCategoria.bind(null, c.id, false)} testoInvio="Ripristina" tono="verde" />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </>
  );
}
