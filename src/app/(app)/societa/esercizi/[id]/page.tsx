import { notFound } from "next/navigation";
import { AnteprimaEsercizio } from "@/components/campo-metri";
import { EditorLibreria } from "@/components/editor-libreria";
import { ModuloAzione } from "@/components/modulo-azione";
import { VediAllegati } from "@/components/vedi-allegati";
import { Intestazione, Scelta } from "@/components/ui";
import { riassuntoEsercizio, riassuntoStazione } from "@/lib/seduta";
import { caricaCategorie } from "@/lib/categorie-lavoro";
import { richiediSocieta } from "@/lib/contesto";
import { COLONNE_ESERCIZIO, leggiVoce, type RigaEsercizio } from "@/lib/libreria";
import { eliminaEsercizio, salvaEsercizio } from "../../../azioni";

export default async function EsercizioLibreria({ params }: PageProps<"/societa/esercizi/[id]">) {
  const { id } = await params;
  const ctx = await richiediSocieta();
  const [{ data }, categorie] = await Promise.all([
    ctx.supabase.from("esercizio").select(COLONNE_ESERCIZIO).eq("id", id).is("archiviato_il", null).maybeSingle(),
    caricaCategorie(ctx),
  ]);
  if (!data) notFound();
  const v = leggiVoce(data as RigaEsercizio, categorie);
  const { id: _, categoria, categoriaId, ...esercizio } = v;
  void _;
  void categoria;

  return (
    <>
      <Intestazione titolo={v.titolo} sottotitolo={`Libreria esercizi${v.categoria ? ` · ${v.categoria}` : ""}`} indietro={{ href: "/societa/esercizi", testo: "Libreria" }} />
      {ctx.puoGestire ? (
        <>
          <ModuloAzione azione={salvaEsercizio.bind(null, id)} testoInvio="Salva esercizio">
            <Scelta etichetta="Categoria" name="categoria_id" defaultValue={categoriaId ?? ""}>
              <option value="">—</option>
              {categorie
                .filter((c) => !c.archiviata || c.id === categoriaId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
            </Scelta>
            <EditorLibreria iniziale={esercizio} societaId={ctx.societa.id} esercizioId={id} />
          </ModuloAzione>
          <details className="mt-6 rounded-2xl border border-slate-200 bg-white">
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-red-700">Togli dalla libreria</summary>
            <div className="border-t border-slate-200 p-4">
              <ModuloAzione azione={eliminaEsercizio.bind(null, id)} testoInvio="Togli" variante="pericolo">
                <p className="text-sm text-slate-600">L&apos;esercizio non compare più nella libreria. Gli allenamenti che lo usano restano come sono.</p>
              </ModuloAzione>
            </div>
          </details>
        </>
      ) : (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3">
          <p className="text-sm text-slate-600">{riassuntoEsercizio(v)}</p>
          {v.stazioni.map((st, k) => (
            <div key={k}>
              {v.stazioni.length > 1 ? (
                <p className="mb-1 text-sm font-semibold">
                  Stazione {k + 1}
                  {st.titolo ? ` · ${st.titolo}` : ""}
                  <span className="font-normal text-slate-500"> · {riassuntoStazione(st)}</span>
                </p>
              ) : null}
              <AnteprimaEsercizio misure={st.campo} area={st.area} elementi={st.elementi} className="mx-auto w-full max-w-sm rounded-xl" />
            </div>
          ))}
          {v.descrizione ? <p className="whitespace-pre-wrap text-sm">{v.descrizione}</p> : null}
          <VediAllegati link={v.link ?? []} immagini={v.immagini ?? []} />
        </div>
      )}
    </>
  );
}
