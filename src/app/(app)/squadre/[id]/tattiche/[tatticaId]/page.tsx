import { notFound } from "next/navigation";
import { CampiProfilo, MappaProfilo } from "@/components/campi-profilo";
import { ModuloAzione } from "@/components/modulo-azione";
import { Campo, Etichetta, Intestazione, Scelta } from "@/components/ui";
import { moduliPer } from "@/lib/bordocampo/moduli";
import { richiediSocieta } from "@/lib/contesto";
import { leggiProfilo } from "@/lib/piano-gara";
import { caricaCatalogo } from "@/lib/catalogo-gioco";
import { eliminaTattica, rendiPrincipale, salvaTattica } from "../../../../azioni";

export default async function SchedaTattica({ params }: PageProps<"/squadre/[id]/tattiche/[tatticaId]">) {
  const { id, tatticaId } = await params;
  const ctx = await richiediSocieta();
  const [{ data: t }, catalogo] = await Promise.all([ctx.supabase
    .from("tattica")
    .select("id, nome, principale, giocatori_per_parte, profilo, squadra (id, nome)")
    .eq("id", tatticaId)
    .eq("squadra_id", id)
    .is("archiviato_il", null)
    .maybeSingle(), caricaCatalogo(ctx)]);
  if (!t) notFound();
  const squadra = t.squadra as unknown as { id: string; nome: string };
  const moduli = moduliPer(t.giocatori_per_parte as number).map((m) => m.nome);

  return (
    <>
      <Intestazione
        titolo={t.nome as string}
        sottotitolo={`Tattica · ${squadra.nome}`}
        indietro={{ href: `/squadre/${id}/tattiche`, testo: "Tattiche" }}
        azione={t.principale ? <Etichetta tono="verde">Principale</Etichetta> : null}
      />

      {ctx.puoGestire ? (
        <>
          <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-3">
            <MappaProfilo profilo={leggiProfilo(t.profilo)} catalogo={catalogo} giocatori={t.giocatori_per_parte as number} />
          </div>
          <ModuloAzione azione={salvaTattica.bind(null, tatticaId)} testoInvio="Salva tattica">
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <Campo etichetta="Nome" name="nome" required defaultValue={t.nome as string} autoComplete="off" />
              <Scelta etichetta="Formato" name="giocatori_per_parte" defaultValue={String(t.giocatori_per_parte)}>
                {[11, 9, 8, 7, 6, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} vs {n}
                  </option>
                ))}
              </Scelta>
            </div>
            <CampiProfilo prefisso="noi" valori={leggiProfilo(t.profilo)} moduli={moduli} catalogo={catalogo} giocatori={t.giocatori_per_parte as number} />
          </ModuloAzione>

          <div className="mt-6 space-y-3 border-t border-slate-200 pt-4">
            {!t.principale ? (
              <ModuloAzione azione={rendiPrincipale.bind(null, id, tatticaId)} testoInvio="Rendi principale" variante="secondario">
                {null}
              </ModuloAzione>
            ) : null}
            <details className="rounded-2xl border border-slate-200 bg-white">
              <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-red-700">Elimina tattica</summary>
              <div className="border-t border-slate-200 p-4">
                <ModuloAzione azione={eliminaTattica.bind(null, id, tatticaId)} testoInvio="Elimina" variante="pericolo">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="conferma" className="h-5 w-5" /> Confermo di eliminare questa tattica
                  </label>
                  <p className="text-xs text-slate-500">Le partite che l&apos;hanno già usata mantengono la loro copia.</p>
                </ModuloAzione>
              </div>
            </details>
          </div>
        </>
      ) : (
        <p className="text-sm text-slate-600">Solo lettura.</p>
      )}
    </>
  );
}
