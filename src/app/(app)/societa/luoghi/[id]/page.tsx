import { notFound } from "next/navigation";
import { ModuloAzione } from "@/components/modulo-azione";
import { AreaTesto, Campo, Intestazione, Scelta, Scheda } from "@/components/ui";
import { richiediSocieta } from "@/lib/contesto";
import { NOMI_FONDO, NOMI_TIPO_LUOGO } from "@/lib/luoghi";
import { FondoEConfini } from "@/components/fondo-e-confini";
import { CampoMetri } from "@/components/campo-metri";
import { leggiConfini, misureCampo } from "@/lib/seduta";
import { aggiornaCampo, aggiornaLuogo, creaCampo } from "../../../azioni";

type CampoRiga = {
  id: string;
  nome: string;
  fondo: string | null;
  formato_massimo: number | null;
  lunghezza_m: number | null;
  larghezza_m: number | null;
  note: string | null;
  confini: unknown;
  archiviato_il: string | null;
};

function CampiCampo({ c }: { c?: CampoRiga }) {
  return (
    <>
      <Campo etichetta="Nome del campo" name="nome" required defaultValue={c?.nome ?? ""} placeholder="Es. Campo 1" />
      <div className="grid grid-cols-1 gap-3">
        <Scelta etichetta="Formato massimo" name="formato_massimo" defaultValue={c?.formato_massimo ?? ""}>
          <option value="">—</option>
          {[11, 9, 7, 5].map((n) => (
            <option key={n} value={n}>
              {n} contro {n}
            </option>
          ))}
        </Scelta>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Campo etichetta="Lunghezza (m)" name="lunghezza_m" inputMode="decimal" defaultValue={c?.lunghezza_m ?? ""} placeholder="Es. 100" />
        <Campo etichetta="Larghezza (m)" name="larghezza_m" inputMode="decimal" defaultValue={c?.larghezza_m ?? ""} placeholder="Es. 60" />
      </div>
      <p className="-mt-1 text-xs text-slate-500">Le misure servono per disegnare gli esercizi in scala. Se mancano si usano quelle tipiche del formato.</p>
      <FondoEConfini misure={misureCampo(c ?? null)} fondo={c?.fondo ?? null} confini={leggiConfini(c?.confini)} />
    </>
  );
}

export default async function SchedaLuogo({ params }: PageProps<"/societa/luoghi/[id]">) {
  const { id } = await params;
  const ctx = await richiediSocieta();
  const { data: luogo } = await ctx.supabase
    .from("luogo")
    .select("id, nome, tipo, indirizzo, note, campo (id, nome, fondo, formato_massimo, lunghezza_m, larghezza_m, note, confini, archiviato_il)")
    .eq("id", id)
    .maybeSingle();
  if (!luogo) notFound();
  const campi = ((luogo.campo ?? []) as CampoRiga[])
    .filter((c) => !c.archiviato_il)
    .sort((a, b) => a.nome.localeCompare(b.nome));

  return (
    <>
      <Intestazione
        titolo={luogo.nome}
        sottotitolo={[NOMI_TIPO_LUOGO[luogo.tipo as string], luogo.indirizzo].filter(Boolean).join(" · ")}
        indietro={{ href: "/societa/luoghi", testo: "Luoghi e campi" }}
      />

      <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-slate-500">Campi ({campi.length})</h2>
      <div className="mb-3 space-y-2">
        {campi.map((c) => (
          <details key={c.id} className="rounded-2xl border border-slate-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
              <CampoMetri misure={misureCampo(c)} className="w-9 shrink-0 rounded" />
              <span className="flex-1 font-semibold">{c.nome}</span>
              <span className="text-sm text-slate-600">
                {[
                  c.fondo ? NOMI_FONDO[c.fondo] : null,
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
          <Campo etichetta="Indirizzo" name="indirizzo" defaultValue={luogo.indirizzo ?? ""} />
          <AreaTesto etichetta="Note" name="note" defaultValue={luogo.note ?? ""} />
        </ModuloAzione>
      </Scheda>
    </>
  );
}
