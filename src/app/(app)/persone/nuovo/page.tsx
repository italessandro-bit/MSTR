import Link from "next/link";
import { redirect } from "next/navigation";
import { CampiRuoloPosizioni } from "@/components/campi-giocatore";
import { ModuloAzione } from "@/components/modulo-azione";
import { Campo, Intestazione, Scelta, Scheda, Vuoto } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { oggiIso } from "@/lib/formato";
import { creaGiocatore } from "../../azioni";

export default async function NuovoGiocatore() {
  const ctx = await richiediSocieta();
  if (!ctx.puoGestire) redirect("/persone");

  const { data: squadre } = await ctx.supabase
    .from("squadra")
    .select("id, nome")
    .eq("stato", "attiva")
    .is("archiviato_il", null)
    .order("nome");

  return (
    <>
      <Intestazione titolo="Nuovo giocatore" indietro={{ href: "/persone", testo: "Persone" }} />
      {(squadre ?? []).length === 0 ? (
        <Vuoto>
          Prima di inserire un giocatore serve almeno una squadra.{" "}
          <Link href="/squadre/nuova" className="font-semibold text-emerald-700">
            Crea una squadra
          </Link>
        </Vuoto>
      ) : (
        <Scheda>
          <ModuloAzione azione={creaGiocatore} testoInvio="Crea giocatore">
            <div className="grid grid-cols-2 gap-3">
              <Campo etichetta="Nome" name="nome" required autoComplete="off" />
              <Campo etichetta="Cognome" name="cognome" required autoComplete="off" />
            </div>
            <Campo
              etichetta="Data di nascita"
              name="data_nascita"
              type="date"
              aiuto="Facoltativa, ma consigliata: aiuta a evitare doppioni."
            />
            <Scelta etichetta="Squadra" name="squadra" required defaultValue={squadre!.length === 1 ? squadre![0].id : ""}>
              <option value="" disabled>
                Scegli la sua squadra…
              </option>
              {squadre!.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </Scelta>
            <CampiRuoloPosizioni />
            <div className="grid grid-cols-2 gap-3">
              <Campo
                etichetta="Numero di maglia"
                name="numero_maglia"
                type="number"
                inputMode="numeric"
                min={0}
                max={99}
              />
              <Campo etichetta="In squadra dal" name="data_inizio" type="date" defaultValue={oggiIso()} required />
            </div>
          </ModuloAzione>
        </Scheda>
      )}
    </>
  );
}
