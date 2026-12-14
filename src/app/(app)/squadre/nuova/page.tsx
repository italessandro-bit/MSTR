import { redirect } from "next/navigation";
import { ModuloAzione } from "@/components/modulo-azione";
import { Campo, Intestazione, Scelta, Scheda } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { creaSquadra } from "../../azioni";

export default async function NuovaSquadra() {
  const ctx = await richiediSocieta();
  if (!ctx.puoGestire) redirect("/");
  const { data: categorie } = await ctx.supabase
    .from("categoria")
    .select("id, nome")
    .is("archiviato_il", null)
    .order("ordine");

  return (
    <>
      <Intestazione
        titolo="Nuova squadra"
        sottotitolo={`Stagione ${ctx.stagione.nome}`}
        indietro={{ href: "/", testo: "Squadre" }}
      />
      <Scheda>
        <ModuloAzione azione={creaSquadra} testoInvio="Crea squadra">
          <Campo etichetta="Nome" name="nome" required placeholder="Es. 2014 Provinciale" />
          <Scelta etichetta="Categoria" name="categoria" defaultValue="">
            <option value="">— Da definire —</option>
            {(categorie ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </Scelta>
          <div className="grid grid-cols-2 gap-3">
            <Campo etichetta="Livello" name="livello" placeholder="Es. Provinciale" />
            <Campo etichetta="Fascia d'età" name="fascia_eta" placeholder="Es. U13" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo etichetta="Anno di nascita da" name="anno_da" type="number" inputMode="numeric" placeholder="2014" />
            <Campo
              etichetta="Anno di nascita a"
              name="anno_a"
              type="number"
              inputMode="numeric"
              placeholder="2014"
              aiuto="Lascia vuoto se è un'annata sola"
            />
          </div>
        </ModuloAzione>
      </Scheda>
    </>
  );
}
