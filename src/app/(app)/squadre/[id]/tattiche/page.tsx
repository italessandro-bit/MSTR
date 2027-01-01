import Link from "next/link";
import { notFound } from "next/navigation";
import { RiassuntoProfilo } from "@/components/campi-profilo";
import { CampoCalcio, FormazioneCampo } from "@/components/campo-calcio";
import { ModuloAzione } from "@/components/modulo-azione";
import { Campo, Etichetta, Intestazione, Scelta, Vuoto } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { leggiProfilo, profiloVuotoDavvero } from "@/lib/piano-gara";
import { caricaAvversari, type Avversario } from "@/lib/avversari";
import { data as formattaData, oggiIso } from "@/lib/formato";
import { caricaCatalogo } from "@/lib/catalogo-gioco";
import { creaTattica } from "../../../azioni";

// Tattiche standard della squadra: una principale e altre alternative.
export default async function Tattiche({ params, searchParams }: PageProps<"/squadre/[id]/tattiche">) {
  const { id } = await params;
  const sezione = (await searchParams).sezione === "avversari" ? "avversari" : "squadra";
  const ctx = await richiediSocieta();
  const [{ data: squadra }, { data: tattiche }, { data: ultima }, catalogo] = await Promise.all([
    ctx.supabase.from("squadra").select("id, nome").eq("id", id).maybeSingle(),
    ctx.supabase
      .from("tattica")
      .select("id, nome, principale, giocatori_per_parte, profilo")
      .eq("squadra_id", id)
      .is("archiviato_il", null)
      .order("principale", { ascending: false })
      .order("nome"),
    ctx.supabase
      .from("attivita")
      .select("partita (giocatori_per_parte)")
      .eq("squadra_id", id)
      .eq("tipo", "partita")
      .is("archiviato_il", null)
      .order("data", { ascending: false })
      .limit(1)
      .maybeSingle(),
    caricaCatalogo(ctx),
  ]);
  if (!squadra) notFound();
  const avversari = sezione === "avversari" ? await caricaAvversari(ctx.supabase, id) : [];
  const oggi = oggiIso();
  const giocatori =
    (ultima?.partita as unknown as { giocatori_per_parte: number } | null)?.giocatori_per_parte ?? 11;

  return (
    <>
      <Intestazione titolo="Tattiche" sottotitolo={squadra.nome} indietro={{ href: `/squadre/${id}`, testo: squadra.nome }} />
      <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-200/70 p-1 text-sm font-semibold">
        {(
          [
            { id: "squadra", testo: "La squadra", href: `/squadre/${id}/tattiche` },
            { id: "avversari", testo: "Avversari", href: `/squadre/${id}/tattiche?sezione=avversari` },
          ] as const
        ).map((s) => (
          <Link
            key={s.id}
            replace
            href={s.href}
            className={`rounded-lg py-2 text-center ${sezione === s.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            {s.testo}
          </Link>
        ))}
      </div>

      {sezione === "avversari" ? (
        <ElencoAvversari squadraId={id} avversari={avversari} oggi={oggi} />
      ) : (
      <>
      <p className="mb-4 text-sm text-slate-600">
        Come gioca la squadra: modulo, alternative e le tre fasi del possesso. Nel piano gara di ogni partita ne scegli
        una e la adatti all&apos;avversario.{" "}
        <Link href="/societa/gioco" className="font-semibold text-emerald-700">
          Personalizza domande e risposte
        </Link>
      </p>

      {(tattiche ?? []).length === 0 ? (
        <div className="mb-4">
          <Vuoto>Nessuna tattica. Crea la prima: sarà la principale.</Vuoto>
        </div>
      ) : (
        <ul className="mb-5 space-y-2.5">
          {(tattiche ?? []).map((t) => (
            <li key={t.id}>
              <Link
                href={`/squadre/${id}/tattiche/${t.id}`}
                className={`block rounded-2xl border bg-white p-4 shadow-sm active:scale-[0.99] ${t.principale ? "border-emerald-500 ring-1 ring-emerald-500" : "border-slate-200"}`}
              >
                <div className="flex gap-3">
                  <CampoCalcio piccolo className="w-16 shrink-0 self-start">
                    <FormazioneCampo
                      modulo={leggiProfilo(t.profilo).modulo}
                      giocatori={t.giocatori_per_parte as number}
                      posti={leggiProfilo(t.profilo).posizioni.base}
                    />
                  </CampoCalcio>
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate font-bold">{t.nome}</span>
                      {t.principale ? <Etichetta tono="verde">Principale</Etichetta> : null}
                      <Etichetta>{t.giocatori_per_parte} vs {t.giocatori_per_parte}</Etichetta>
                    </div>
                    <RiassuntoProfilo profilo={leggiProfilo(t.profilo)} catalogo={catalogo} />
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {ctx.puoGestire ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-bold">Nuova tattica</h2>
          <ModuloAzione azione={creaTattica.bind(null, id)} testoInvio="Crea e compila">
            <Campo etichetta="Nome" name="nome" required placeholder="Es. 4-3-3 palleggio, 3-5-2 difensiva" autoComplete="off" />
            <Scelta etichetta="Giocatori per parte" name="giocatori_per_parte" defaultValue={String(giocatori)}>
              {[11, 9, 8, 7, 6, 5].map((n) => (
                <option key={n} value={n}>
                  {n} contro {n}
                </option>
              ))}
            </Scelta>
          </ModuloAzione>
        </section>
      ) : null}
      </>
      )}
    </>
  );
}

function ElencoAvversari({ squadraId, avversari, oggi }: { squadraId: string; avversari: Avversario[]; oggi: string }) {
  if (avversari.length === 0) return <Vuoto>Nessun avversario a calendario. Aggiungi le partite della squadra.</Vuoto>;
  // Prima chi si affronta prima; poi chi è già stato affrontato
  const prossima = (a: Avversario) => a.partite.find((p) => p.data >= oggi)?.data ?? "9999";
  const ordinati = [...avversari].sort((a, b) => prossima(a).localeCompare(prossima(b)) || a.nome.localeCompare(b.nome));
  return (
    <>
      <p className="mb-4 text-sm text-slate-600">
        Una scheda per ogni avversario a calendario: è la stessa che trovi nel piano gara delle partite contro di
        lui, e si aggiorna da entrambe le parti.
      </p>
      <ul className="space-y-2">
        {ordinati.map((a) => {
          const p = a.partite.find((x) => x.data >= oggi);
          const vuota = profiloVuotoDavvero(a.profilo);
          const giocatori = (p ?? a.partite.at(-1))?.giocatori ?? 11;
          return (
            <li key={a.chiave}>
              <Link
                href={`/squadre/${squadraId}/avversari/${encodeURIComponent(a.nome)}`}
                className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm active:scale-[0.99]"
              >
                <CampoCalcio piccolo className="w-12 shrink-0">
                  <FormazioneCampo modulo={a.profilo.modulo} giocatori={giocatori} posti={a.profilo.posizioni.base} tono="scuro" />
                </CampoCalcio>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{a.nome}</p>
                  <p className="text-xs text-slate-500">
                    {p ? `Prossima: ${formattaData(p.data)} · ${p.inCasa ? "in casa" : "fuori"}` : a.partite.length ? "Già affrontato" : "Non più a calendario"}
                    {a.profilo.modulo ? ` · ${a.profilo.modulo}` : ""}
                  </p>
                </div>
                {vuota ? <Etichetta>Da compilare</Etichetta> : <Etichetta tono="verde">Compilata</Etichetta>}
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
