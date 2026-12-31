import Link from "next/link";
import { notFound } from "next/navigation";
import { ModuloAzione } from "@/components/modulo-azione";
import { Campo, Etichetta, Intestazione, Scelta, Vuoto } from "@/components/ui";
import { TIPI_COMPETIZIONE, caricaCompetizioniSquadra, type CompetizioneSquadra } from "@/lib/competizioni";
import { richiediSocieta } from "@/lib/contesto";
import { oggiIso } from "@/lib/formato";
import {
  creaCompetizione,
  eliminaCompetizione,
  modificaCompetizione,
  spostaPartiteCompetizione,
} from "../../../azioni";

// Campionati, gironi, tornei e coppe della squadra nella stagione.
export default async function Campionati({ params }: PageProps<"/squadre/[id]/campionati">) {
  const { id } = await params;
  const ctx = await richiediSocieta();
  const [{ data: squadra }, competizioni] = await Promise.all([
    ctx.supabase.from("squadra").select("id, nome").eq("id", id).maybeSingle(),
    caricaCompetizioniSquadra(ctx.supabase, id, ctx.stagione.id, oggiIso()),
  ]);
  if (!squadra) notFound();

  return (
    <>
      <Intestazione
        titolo="Campionati e tornei"
        sottotitolo={`${squadra.nome} · Stagione ${ctx.stagione.nome}`}
        indietro={{ href: `/squadre/${id}/partite`, testo: "Partite" }}
      />

      {competizioni.length === 0 ? (
        <div className="mb-4">
          <Vuoto>Nessun campionato o torneo per questa squadra.</Vuoto>
        </div>
      ) : (
        <ul className="mb-5 space-y-2.5">
          {competizioni.map((c) => (
            <li key={c.id}>
              <Voce c={c} squadraId={id} altre={competizioni.filter((x) => x.id !== c.id)} puoGestire={ctx.puoGestire} />
            </li>
          ))}
        </ul>
      )}

      {ctx.puoGestire ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-bold">Aggiungi campionato, girone o torneo</h2>
          <ModuloAzione azione={creaCompetizione.bind(null, id)} testoInvio="Aggiungi">
            <Campo etichetta="Nome" name="nome" required placeholder="Es. Under 14 Provinciale – Girone B" autoComplete="off" />
            <Scelta etichetta="Tipo" name="tipo" defaultValue="campionato">
              {Object.entries(TIPI_COMPETIZIONE).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </Scelta>
          </ModuloAzione>
        </section>
      ) : null}
    </>
  );
}

function Voce({
  c,
  squadraId,
  altre,
  puoGestire,
}: {
  c: CompetizioneSquadra;
  squadraId: string;
  altre: CompetizioneSquadra[];
  puoGestire: boolean;
}) {
  const filtro = c.tipo === "campionato" ? `?tipo=campionato&girone=${c.id}` : "";
  return (
    <details className="group rounded-2xl border border-slate-200 bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{c.nome}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
            <Etichetta tono={c.tipo === "campionato" ? "verde" : "ambra"}>{TIPI_COMPETIZIONE[c.tipo]}</Etichetta>
            {c.partite === 0 ? "Nessuna partita" : `${c.partite} partite · ${c.daGiocare} da giocare`}
          </span>
        </span>
        {puoGestire ? <span className="text-sm font-semibold text-emerald-700 group-open:hidden">Modifica</span> : null}
      </summary>

      <div className="space-y-4 border-t border-slate-200 p-4">
        {c.partite > 0 ? (
          <Link href={`/squadre/${squadraId}/partite${filtro}`} className="block text-sm font-semibold text-emerald-700">
            Vedi le partite ›
          </Link>
        ) : null}
        {c.altreSquadre.length ? (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Usato anche da: {c.altreSquadre.join(", ")}. Nome e tipo cambiano anche per loro.
          </p>
        ) : null}

        {puoGestire ? (
          <>
            <ModuloAzione azione={modificaCompetizione.bind(null, c.id)} testoInvio="Salva" variante="secondario">
              <Campo etichetta="Nome" name="nome" required defaultValue={c.nome} autoComplete="off" />
              <Scelta etichetta="Tipo" name="tipo" defaultValue={c.tipo}>
                {Object.entries(TIPI_COMPETIZIONE).map(([k, t]) => (
                  <option key={k} value={k}>
                    {t}
                  </option>
                ))}
              </Scelta>
            </ModuloAzione>

            {c.partite > 0 ? (
              <ModuloAzione
                azione={spostaPartiteCompetizione.bind(null, squadraId, c.id)}
                testoInvio={`Sposta le ${c.partite} partite`}
                variante="secondario"
              >
                <Scelta etichetta="Sposta tutte le partite in" name="destinazione" required defaultValue="">
                  <option value="" disabled>
                    Scegli…
                  </option>
                  {altre.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nome}
                    </option>
                  ))}
                  <option value="amichevole">Amichevoli</option>
                </Scelta>
              </ModuloAzione>
            ) : null}

            {c.partite === 0 ? (
              <ModuloAzione azione={eliminaCompetizione.bind(null, squadraId, c.id)} testoInvio="Elimina" variante="pericolo">
                {null}
              </ModuloAzione>
            ) : (
              <p className="text-xs text-slate-500">Per eliminarlo, sposta prima le sue partite.</p>
            )}
          </>
        ) : null}
      </div>
    </details>
  );
}
