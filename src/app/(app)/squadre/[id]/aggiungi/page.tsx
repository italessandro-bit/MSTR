import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ModuloAzione } from "@/components/modulo-azione";
import { Campo, Intestazione, Scelta, Scheda, classiBottone } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { data, oggiIso } from "@/lib/formato";
import { aggiungiAllaSquadra } from "../../../azioni";

export default async function Aggiungi({ params, searchParams }: PageProps<"/squadre/[id]/aggiungi">) {
  const { id } = await params;
  const sp = await searchParams;
  const tipo = sp.tipo === "staff" ? "staff" : "giocatore";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const personaScelta = typeof sp.persona === "string" ? sp.persona : null;

  const ctx = await richiediSocieta();
  if (!ctx.puoGestire) redirect(`/squadre/${id}`);

  const { data: squadra } = await ctx.supabase.from("squadra").select("id, nome").eq("id", id).maybeSingle();
  if (!squadra) notFound();

  const { data: ruoliStaff } = await ctx.supabase
    .from("ruolo_staff")
    .select("id, nome")
    .is("archiviato_il", null)
    .order("ordine");

  let risultati: { id: string; nome: string; cognome: string; data_nascita: string | null }[] = [];
  if (q.length >= 2) {
    const filtro = q.replace(/[%,()]/g, " ");
    const { data: trovate } = await ctx.supabase
      .from("persona")
      .select("id, nome, cognome, data_nascita")
      .is("archiviato_il", null)
      .or(`nome.ilike.%${filtro}%,cognome.ilike.%${filtro}%`)
      .order("cognome")
      .limit(20);
    risultati = trovate ?? [];
  }

  let persona: { id: string; nome: string; cognome: string; data_nascita: string | null } | null = null;
  if (personaScelta) {
    const { data: p } = await ctx.supabase
      .from("persona")
      .select("id, nome, cognome, data_nascita")
      .eq("id", personaScelta)
      .maybeSingle();
    persona = p;
  }

  const base = `/squadre/${id}/aggiungi?tipo=${tipo}`;
  const titolo = tipo === "staff" ? "Aggiungi allo staff" : "Aggiungi giocatore";
  const azione = aggiungiAllaSquadra.bind(null, id, tipo, persona?.id ?? null);
  const indietro = `/squadre/${id}${tipo === "staff" ? "?vista=staff" : ""}`;

  return (
    <>
      <Intestazione titolo={titolo} sottotitolo={squadra.nome} indietro={{ href: indietro, testo: squadra.nome }} />

      {!persona ? (
        <Scheda className="mb-4">
          <p className="mb-2 text-sm font-medium text-slate-700">È già nell&apos;anagrafica della società?</p>
          <form action={`/squadre/${id}/aggiungi`} className="flex gap-2">
            <input type="hidden" name="tipo" value={tipo} />
            <input
              name="q"
              defaultValue={q}
              placeholder="Cerca per nome o cognome"
              className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2.5 text-base"
            />
            <button className={classiBottone.secondario}>Cerca</button>
          </form>
          {q.length >= 2 ? (
            risultati.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">Nessuna persona trovata: inseriscila qui sotto.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {risultati.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`${base}&persona=${r.id}`}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <span className="font-semibold">
                        {r.cognome} {r.nome}
                      </span>
                      <span className="text-slate-500">
                        {r.data_nascita ? data(r.data_nascita) : "data di nascita mancante"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </Scheda>
      ) : null}

      <Scheda>
        {persona ? (
          <div className="mb-4 flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2">
            <span className="font-semibold">
              {persona.cognome} {persona.nome}
            </span>
            <Link href={base} className="text-sm font-medium text-emerald-700">
              Cambia
            </Link>
          </div>
        ) : (
          <p className="mb-3 text-sm font-medium text-slate-700">Nuova persona</p>
        )}

        <ModuloAzione azione={azione} testoInvio="Aggiungi">
          {!persona ? (
            <>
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
            </>
          ) : null}

          {tipo === "giocatore" ? (
            <div className="grid grid-cols-2 gap-3">
              <Campo
                etichetta="Numero di maglia"
                name="numero_maglia"
                type="number"
                inputMode="numeric"
                min={0}
                max={99}
                aiuto="Se vuoto, si assegna partita per partita"
              />
              <Campo etichetta="Ruolo" name="ruolo_campo" placeholder="Es. Difensore" />
            </div>
          ) : (
            <>
              <Scelta etichetta="Ruolo nello staff" name="ruolo_staff" required defaultValue="">
                <option value="" disabled>
                  Scegli…
                </option>
                {(ruoliStaff ?? []).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nome}
                  </option>
                ))}
              </Scelta>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="responsabile" className="h-5 w-5 accent-emerald-700" />
                Allenatore responsabile della squadra
              </label>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Campo etichetta="In squadra dal" name="data_inizio" type="date" defaultValue={oggiIso()} required />
            <Scelta etichetta="Legame" name="natura" defaultValue="principale">
              <option value="principale">Principale</option>
              <option value="secondaria">{tipo === "staff" ? "Collaborazione" : "Secondaria"}</option>
            </Scelta>
          </div>
        </ModuloAzione>
      </Scheda>
    </>
  );
}
