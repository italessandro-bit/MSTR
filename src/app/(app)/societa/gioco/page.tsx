import { EditorZone } from "@/components/campo-interattivo";
import { ModuloCompatto } from "@/components/modulo-azione";
import { Intestazione } from "@/components/ui";
import { caricaCatalogo } from "@/lib/catalogo-gioco";
import { richiediSocieta } from "@/lib/contesto";
import { FASI, ORDINE_FASI, type Dimensione } from "@/lib/piano-gara";
import {
  aggiungiDomanda,
  aggiungiRisposta,
  archiviaVoceGioco,
  modificaDomanda,
  modificaRisposta,
  spostaSuVoceGioco,
} from "../../azioni";

const SEZIONI: { id: Dimensione["fase"]; titolo: string; spiegazione: string }[] = [
  { id: "condizioni", titolo: "SE: quando cambia modulo", spiegazione: "Le situazioni che fanno scattare un modulo alternativo." },
  ...ORDINE_FASI.map((id) => {
    const f = FASI.find((x) => x.id === id)!;
    return { id: f.id, titolo: `${f.gruppo} · ${f.titolo}`, spiegazione: f.spiegazione };
  }),
];

const campo =
  "h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

// Classificazione del gioco della società: domande e risposte per fase.
export default async function ClassificazioneGioco() {
  const ctx = await richiediSocieta();
  const catalogo = await caricaCatalogo(ctx);
  const puo = ctx.puoGestire;

  return (
    <>
      <Intestazione
        titolo="Classificazione del gioco"
        sottotitolo="Domande e risposte per descrivere avversari e tattiche"
        indietro={{ href: "/societa", testo: "Società" }}
      />
      <div className="mb-4 space-y-1 rounded-2xl bg-slate-100 p-3 text-xs text-slate-700">
        <p>
          <b>Regole per restare chiari:</b> una domanda descrive un solo aspetto; le risposte di una domanda a scelta
          singola si escludono a vicenda; lo stesso concetto non va ripetuto in due domande della stessa fase.
        </p>
        <p>Il campo accanto a ogni risposta indica le sue zone: toccalo per cambiarle. Le schede le mostrano sulla mappa.</p>
        <p>Rinominare una risposta la cambia in tutte le schede. Togliendola, le schede che la usano la mostrano ancora come &quot;tolta&quot;.</p>
      </div>

      <div className="space-y-3">
        {SEZIONI.map((sez) => {
          const domande = catalogo.filter((d) => d.fase === sez.id);
          const attive = domande.filter((d) => !d.archiviata);
          const tolte = domande.filter((d) => d.archiviata);
          return (
            <details key={sez.id} className="group rounded-2xl border border-slate-200 bg-white">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{sez.titolo}</span>
                  <span className="block truncate text-xs text-slate-500">{attive.map((d) => d.nome).join(" · ") || sez.spiegazione}</span>
                </span>
                <span className="text-slate-400 transition group-open:rotate-90">›</span>
              </summary>
              <div className="space-y-3 border-t border-slate-100 p-3">
                <p className="text-xs text-slate-500">{sez.spiegazione}</p>
                {attive.map((d, i) => (
                  <Domanda key={d.id} d={d} prima={i === 0} puo={puo} />
                ))}
                {puo && sez.id !== "condizioni" ? (
                  <ModuloCompatto azione={aggiungiDomanda.bind(null, sez.id)} testoInvio="+ Domanda" tono="verde">
                    <input name="nome" placeholder="Nuova domanda" className={campo} />
                    <select name="multipla" defaultValue="no" className="h-9 rounded-lg border border-slate-300 bg-white px-1.5 text-xs">
                      <option value="no">Una risposta</option>
                      <option value="si">Più risposte</option>
                    </select>
                  </ModuloCompatto>
                ) : null}
                {puo && tolte.length ? (
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <p className="mb-1.5 text-xs font-bold text-slate-500">Domande tolte</p>
                    {tolte.map((d) => (
                      <ModuloCompatto key={d.id} azione={archiviaVoceGioco.bind(null, "dimensione_gioco", d.id, false)} testoInvio="Rimetti" className="mb-1">
                        <span className="min-w-0 flex-1 truncate text-sm text-slate-500 line-through">{d.nome}</span>
                      </ModuloCompatto>
                    ))}
                  </div>
                ) : null}
              </div>
            </details>
          );
        })}
      </div>
    </>
  );
}

function Domanda({ d, prima, puo }: { d: Dimensione; prima: boolean; puo: boolean }) {
  const attive = d.opzioni.filter((o) => !o.archiviata);
  const tolte = d.opzioni.filter((o) => o.archiviata);
  if (!puo) {
    return (
      <div className="rounded-xl border border-slate-200 p-3">
        <p className="text-sm font-bold">{d.nome}</p>
        <p className="text-xs text-slate-500">{attive.map((o) => o.testo).join(" · ")}</p>
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 p-2.5">
      <ModuloCompatto azione={modificaDomanda.bind(null, d.id)} testoInvio="Salva" className="space-y-1.5">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <input name="nome" defaultValue={d.nome} className={`${campo} w-full flex-none font-bold`} aria-label="Domanda" />
          <div className="flex gap-1.5">
            <input name="aiuto" defaultValue={d.aiuto ?? ""} placeholder="Spiegazione (facoltativa)" className={`${campo} text-xs`} />
            <select name="multipla" defaultValue={d.multipla ? "si" : "no"} className="h-9 rounded-lg border border-slate-300 bg-white px-1.5 text-xs">
              <option value="no">Una risposta</option>
              <option value="si">Più risposte</option>
            </select>
          </div>
        </div>
      </ModuloCompatto>

      <ul className="space-y-1 pl-2">
        {attive.map((o, i) => (
          <li key={o.id} className="flex items-center gap-1">
            <ModuloCompatto azione={modificaRisposta.bind(null, o.id)} testoInvio="✓" titolo="Salva" className="min-w-0 flex-1">
              <EditorZone zone={o.zone} />
              <input name="testo" defaultValue={o.testo} className={campo} aria-label="Risposta" />
            </ModuloCompatto>
            {i > 0 ? (
              <ModuloCompatto azione={spostaSuVoceGioco.bind(null, "opzione_gioco", o.id)} testoInvio="↑" titolo="Sposta su" />
            ) : (
              <span className="w-[34px]" />
            )}
            <ModuloCompatto azione={archiviaVoceGioco.bind(null, "opzione_gioco", o.id, true)} testoInvio="✕" titolo="Togli" tono="rosso" />
          </li>
        ))}
      </ul>
      <ModuloCompatto azione={aggiungiRisposta.bind(null, d.id)} testoInvio="+ Risposta" className="pl-2">
        <input name="testo" placeholder="Nuova risposta" className={campo} />
      </ModuloCompatto>
      {tolte.length ? (
        <div className="flex flex-wrap items-center gap-1.5 pl-2 text-xs text-slate-500">
          Tolte:
          {tolte.map((o) => (
            <ModuloCompatto key={o.id} azione={archiviaVoceGioco.bind(null, "opzione_gioco", o.id, false)} testoInvio={`↺ ${o.testo}`} titolo="Rimetti" />
          ))}
        </div>
      ) : null}

      <div className="flex justify-end gap-1.5 border-t border-slate-100 pt-2">
        {!prima ? <ModuloCompatto azione={spostaSuVoceGioco.bind(null, "dimensione_gioco", d.id)} testoInvio="↑ Domanda su" /> : null}
        {d.fase !== "condizioni" ? (
          <ModuloCompatto azione={archiviaVoceGioco.bind(null, "dimensione_gioco", d.id, true)} testoInvio="Togli domanda" tono="rosso" />
        ) : null}
      </div>
    </div>
  );
}
