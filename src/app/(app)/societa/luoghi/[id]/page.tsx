import { notFound } from "next/navigation";
import { ModuloAzione } from "@/components/modulo-azione";
import { AreaTesto, Campo, Intestazione, Scelta, Scheda } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { linkMappa, NOMI_FONDO, NOMI_TIPO_LUOGO } from "@/lib/luoghi";
import { IndirizzoMappa } from "@/components/indirizzo-mappa";
import type { Fondo } from "@/lib/disegno-campo";
import { ConfigurazioneCampo } from "@/components/configurazione-campo";
import { CampoMetri } from "@/components/campo-metri";
import { leggiConfini, misuraTesto, misureCampo } from "@/lib/seduta";
import { ModuloCompatto } from "@/components/modulo-azione";
import {
  aggiornaCampo,
  aggiornaLuogo,
  creaCampo,
  creaConfigurazione,
  eliminaCampo,
  eliminaConfigurazione,
  eliminaLuogo,
  ripristinaCampo,
  ripristinaLuogo,
  salvaConfigurazione,
} from "../../../azioni";
import { EditorConfigurazione } from "@/components/editor-configurazione";
import { PartiCampo, unitaVista } from "@/components/campo-metri";
import { leggiConfigurazione, modelliConfigurazione, NOMI_USO } from "@/lib/configurazioni";

type CampoRiga = {
  id: string;
  nome: string;
  fondo: string | null;
  formato_massimo: number | null;
  lunghezza_m: number | null;
  larghezza_m: number | null;
  note: string | null;
  linee: string | null;
  aspetto: string | null;
  colore: string | null;
  confini: unknown;
  archiviato_il: string | null;
};

function CampiCampo({ c }: { c?: CampoRiga }) {
  return (
    <>
      <Campo etichetta="Nome del campo" name="nome" required defaultValue={c?.nome ?? ""} placeholder="Es. Campo 1" />
      <ConfigurazioneCampo
        iniziale={{
          formato: c?.formato_massimo ?? null,
          lunghezza: c?.lunghezza_m ?? null,
          larghezza: c?.larghezza_m ?? null,
          fondo: c?.fondo ?? null,
          linee: c?.linee ?? null,
          aspetto: c?.aspetto ?? null,
          colore: c?.colore ?? null,
          confini: leggiConfini(c?.confini),
        }}
      />
    </>
  );
}

type RigaConfigurazione = { id: string; campo_id: string; nome: string; uso: string; parti: unknown };

// Configurazioni dei campi; a un campo che non ne ha mai avute si danno
// quelle tipiche per le sue misure
async function caricaConfigurazioni(ctx: Awaited<ReturnType<typeof richiediSocieta>>, campi: CampoRiga[]) {
  const mappa = new Map<string, RigaConfigurazione[]>();
  if (!campi.length) return mappa;
  const ids = campi.map((c) => c.id);
  const { data } = await ctx.supabase
    .from("configurazione_campo")
    .select("id, campo_id, nome, uso, parti, archiviato_il")
    .in("campo_id", ids)
    .order("uso")
    .order("ordine");
  const righe = (data ?? []) as (RigaConfigurazione & { archiviato_il: string | null })[];
  const senza = campi.filter((c) => !righe.some((r) => r.campo_id === c.id));
  if (senza.length && ctx.puoGestire) {
    const nuove = senza.flatMap((c) =>
      modelliConfigurazione(misureCampo(c)).map((m, i) => ({ societa_id: ctx.societa.id, campo_id: c.id, nome: m.nome, uso: m.uso, parti: m.parti, ordine: i })),
    );
    const { data: inserite } = await ctx.supabase.from("configurazione_campo").insert(nuove).select("id, campo_id, nome, uso, parti, archiviato_il");
    righe.push(...((inserite ?? []) as typeof righe));
  }
  for (const r of righe) {
    if (r.archiviato_il) continue;
    mappa.set(r.campo_id, [...(mappa.get(r.campo_id) ?? []), r]);
  }
  return mappa;
}

function SezioneConfigurazioni({ campo, configurazioni }: { campo: CampoRiga; configurazioni: RigaConfigurazione[] }) {
  const m = misureCampo(campo);
  const u = unitaVista({ x: 0, y: 0, w: m.larghezza, h: m.lunghezza });
  return (
    <div className="mt-5">
      <p className="text-sm font-bold text-slate-800">Configurazioni</p>
      <p className="mb-2 text-xs text-slate-500">Come si divide il campo per gli allenamenti e per le partite.</p>
      {(["allenamento", "partita"] as const).map((uso) => {
        const elenco = configurazioni.filter((x) => x.uso === uso);
        return (
          <div key={uso} className="mb-3">
            <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">{NOMI_USO[uso]}</p>
            {elenco.length === 0 ? <p className="text-xs text-slate-400">Nessuna</p> : null}
            <div className="space-y-1.5">
              {elenco.map((x) => {
                const conf = leggiConfigurazione(x, m);
                return (
                  <details key={x.id} className="rounded-xl border border-slate-200 bg-white">
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2">
                      <CampoMetri misure={m} className="w-10 shrink-0 rounded">
                        <PartiCampo parti={conf.parti} u={u} />
                      </CampoMetri>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{conf.nome}</span>
                        <span className="block truncate text-xs text-slate-500">
                          {conf.parti.map((p) => `${p.nome}${p.formato ? ` (a ${p.formato})` : ""} ${misuraTesto(p.area)}`).join(" · ")}
                        </span>
                      </span>
                      <span className="text-xs font-semibold text-emerald-700">Modifica</span>
                    </summary>
                    <div className="border-t border-slate-100 p-3">
                      <ModuloAzione azione={salvaConfigurazione.bind(null, x.id, campo.id)} testoInvio="Salva configurazione">
                        <EditorConfigurazione misure={m} iniziale={conf} />
                      </ModuloAzione>
                      <ModuloCompatto azione={eliminaConfigurazione.bind(null, x.id)} testoInvio="Elimina configurazione" tono="rosso" className="mt-3" />
                    </div>
                  </details>
                );
              })}
            </div>
          </div>
        );
      })}
      <details className="rounded-xl border border-dashed border-emerald-600 bg-emerald-50/40">
        <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-semibold text-emerald-700">+ Nuova configurazione</summary>
        <div className="border-t border-emerald-200 p-3">
          <ModuloAzione azione={creaConfigurazione.bind(null, campo.id)} testoInvio="Aggiungi configurazione">
            <EditorConfigurazione misure={m} iniziale={null} modelli={modelliConfigurazione(m)} />
          </ModuloAzione>
        </div>
      </details>
    </div>
  );
}

export default async function SchedaLuogo({ params }: PageProps<"/societa/luoghi/[id]">) {
  const { id } = await params;
  const ctx = await richiediSocieta();
  const { data: luogo } = await ctx.supabase
    .from("luogo")
    .select("id, nome, tipo, indirizzo, link_mappa, note, archiviato_il, campo (id, nome, fondo, formato_massimo, lunghezza_m, larghezza_m, note, linee, aspetto, colore, confini, archiviato_il)")
    .eq("id", id)
    .maybeSingle();
  if (!luogo) notFound();
  const tutti = ((luogo.campo ?? []) as CampoRiga[]).sort((a, b) => a.nome.localeCompare(b.nome));
  const configurazioni = await caricaConfigurazioni(ctx, tutti.filter((c) => !c.archiviato_il));
  const campi = tutti.filter((c) => !c.archiviato_il);
  const eliminati = tutti.filter((c) => c.archiviato_il);

  return (
    <>
      <Intestazione
        titolo={luogo.nome}
        sottotitolo={[NOMI_TIPO_LUOGO[luogo.tipo as string], luogo.indirizzo].filter(Boolean).join(" · ")}
        indietro={{ href: "/societa/luoghi", testo: "Luoghi e campi" }}
      />

      {linkMappa(luogo.indirizzo as string | null, luogo.nome as string, luogo.link_mappa as string | null) ? (
        <a
          href={linkMappa(luogo.indirizzo as string | null, luogo.nome as string, luogo.link_mappa as string | null)!}
          target="_blank"
          rel="noreferrer"
          className="mb-4 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
        >
          <span className="font-semibold">📍 Apri in Google Maps</span>
          <span className="truncate pl-3 text-sm text-slate-500">{(luogo.indirizzo as string | null) ?? ""}</span>
        </a>
      ) : null}

      <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Campi ({campi.length})</h2>
      <div className="mb-3 space-y-2">
        {campi.map((c) => (
          <details key={c.id} className="rounded-2xl border border-slate-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
              <CampoMetri misure={misureCampo(c)} className="w-9 shrink-0 rounded" />
              <span className="flex-1 font-semibold">{c.nome}</span>
              <span className="text-sm text-slate-600">
                {[
                  c.fondo ? NOMI_FONDO[c.fondo as Fondo] : null,
                  c.formato_massimo ? `${c.formato_massimo} vs ${c.formato_massimo}` : null,
                  c.lunghezza_m && c.larghezza_m ? `${c.lunghezza_m}×${c.larghezza_m} m` : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Modifica"}
              </span>
            </summary>
            <div className="border-t border-slate-200 p-4">
              <ModuloAzione azione={aggiornaCampo.bind(null, c.id)} testoInvio="Salva campo">
                <CampiCampo c={c} />
              </ModuloAzione>
              <SezioneConfigurazioni campo={c} configurazioni={configurazioni.get(c.id) ?? []} />
              <details className="mt-4 rounded-xl border border-red-200">
                <summary className="cursor-pointer list-none px-3 py-2.5 text-sm font-semibold text-red-700">Elimina campo</summary>
                <div className="px-3 pb-3">
                  <ModuloAzione azione={eliminaCampo.bind(null, c.id)} testoInvio={`Elimina ${c.nome}`} variante="pericolo">
                    <p className="text-xs text-slate-600">
                      Il campo sparisce da elenchi e scelte. Le attività passate lo mantengono. Se è usato da allenamenti,
                      partite o programmi futuri ti avviso prima.
                    </p>
                  </ModuloAzione>
                </div>
              </details>
            </div>
          </details>
        ))}
      </div>

      <details className="mb-5 rounded-2xl border border-dashed border-emerald-600 bg-emerald-50/40" open={campi.length === 0}>
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-emerald-700">+ Aggiungi campo</summary>
        <div className="border-t border-emerald-200 p-4">
          <ModuloAzione azione={creaCampo.bind(null, id)} testoInvio="Aggiungi campo">
            <CampiCampo />
          </ModuloAzione>
        </div>
      </details>

      {eliminati.length ? (
        <details className="mb-5 rounded-2xl border border-slate-200 bg-white">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-slate-600">Campi eliminati ({eliminati.length})</summary>
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {eliminati.map((c) => (
              <li key={c.id} className="flex items-center gap-2 px-4 py-2">
                <span className="flex-1 text-sm text-slate-500 line-through">{c.nome}</span>
                <ModuloCompatto azione={ripristinaCampo.bind(null, c.id)} testoInvio="Ripristina" tono="verde" />
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {luogo.archiviato_il ? (
        <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Questo luogo è stato eliminato.
          <ModuloAzione azione={ripristinaLuogo.bind(null, id)} testoInvio="Ripristina il luogo con i suoi campi">
            {null}
          </ModuloAzione>
        </div>
      ) : null}

      <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Dati del luogo</h2>
      <Scheda>
        <ModuloAzione azione={aggiornaLuogo.bind(null, id)} testoInvio="Salva luogo">
          <Campo etichetta="Nome" name="nome" required defaultValue={luogo.nome} />
          <Scelta etichetta="Tipo" name="tipo" defaultValue={luogo.tipo as string}>
            {Object.entries(NOMI_TIPO_LUOGO).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </Scelta>
          <IndirizzoMappa indirizzo={luogo.indirizzo as string | null} link={luogo.link_mappa as string | null} nome={luogo.nome as string} />
          <AreaTesto etichetta="Note" name="note" defaultValue={luogo.note ?? ""} />
        </ModuloAzione>
      </Scheda>
      {!luogo.archiviato_il ? (
        <details className="mt-5 rounded-2xl border border-red-200 bg-white">
          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-red-700">Elimina {luogo.nome}</summary>
          <div className="border-t border-red-100 p-4">
            <ModuloAzione azione={eliminaLuogo.bind(null, id)} testoInvio="Elimina luogo e campi" variante="pericolo">
              <p className="text-xs text-slate-600">
                Il luogo e tutti i suoi campi spariscono da elenchi e scelte. Le attività passate li mantengono. Se un
                campo è usato da allenamenti, partite o programmi futuri ti avviso prima. Potrai ripristinarlo da Luoghi
                e campi.
              </p>
            </ModuloAzione>
          </div>
        </details>
      ) : null}
    </>
  );
}
