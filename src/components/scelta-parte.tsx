"use client";

import type { ReactNode } from "react";
import { CampoMetri, PartiCampo, unitaVista } from "@/components/campo-metri";
import { COLORI_PARTI } from "@/lib/configurazioni";
import { arrotonda, misuraTesto, porzioniPronte, type ConfigurazioneDelCampo, type Misure, type Rettangolo } from "@/lib/seduta";

export type SceltaParte = { configurazione: string | null; parte: number | null };
export const NESSUNA_SCELTA: SceltaParte = { configurazione: null, parte: null };

// Configurazione attiva (se esiste ancora) e modo della scelta
export function statoScelta(m: Misure, porzione: Rettangolo | null, scelta: SceltaParte, manuale: boolean) {
  const conf = scelta.configurazione ? (m.configurazioni?.find((c) => c.id === scelta.configurazione) ?? null) : null;
  const modo: "intero" | "configurazione" | "manuale" = conf ? "configurazione" : porzione || manuale ? "manuale" : "intero";
  return { conf, modo };
}

// La parte di una configurazione sotto il dito (la più piccola)
export function parteSotto(conf: ConfigurazioneDelCampo, q: { x: number; y: number }): number | null {
  const l = conf.parti
    .map((p, i) => ({ i, a: p.area }))
    .filter(({ a }) => q.x >= a.x && q.x <= a.x + a.w && q.y >= a.y && q.y <= a.y + a.h)
    .sort((x, y) => x.a.w * x.a.h - y.a.w * y.a.h);
  return l.length ? l[0].i : null;
}

// Dove ci alleniamo sul campo: tutto il campo, una parte di una delle
// configurazioni del campo, oppure una parte disegnata a mano
export function SceltaParteCampo({
  misure: m,
  porzione,
  scelta,
  manuale,
  onManuale,
  onCambia,
}: {
  misure: Misure;
  porzione: Rettangolo | null;
  scelta: SceltaParte;
  manuale: boolean;
  onManuale: (v: boolean) => void;
  onCambia: (porzione: Rettangolo | null, scelta: SceltaParte) => void;
}) {
  const { conf, modo } = statoScelta(m, porzione, scelta, manuale);
  const confs = m.configurazioni ?? [];
  const u = unitaVista({ x: 0, y: 0, w: m.larghezza, h: m.lunghezza });
  const perAllenamenti = confs.filter((c) => c.uso === "allenamento");
  const perPartite = confs.filter((c) => c.uso === "partita");

  const tessera = (chiave: string, attiva: boolean, nome: string, disegno: ReactNode, onClick: () => void) => (
    <button
      key={chiave}
      type="button"
      onClick={onClick}
      aria-pressed={attiva}
      className={`flex w-[4.6rem] shrink-0 flex-col items-center rounded-xl border-2 bg-white p-1 ${attiva ? "border-emerald-600 ring-2 ring-emerald-600/20" : "border-slate-200"}`}
    >
      <span className="flex h-16 items-center justify-center">{disegno}</span>
      <span className="mt-0.5 line-clamp-2 text-center text-[10px] font-semibold leading-tight text-slate-700">{nome}</span>
    </button>
  );
  const mini = (children?: ReactNode) => (
    <CampoMetri misure={m} className="rounded" style={{ height: "4rem", width: "auto" }}>
      {children}
    </CampoMetri>
  );
  const scegliConf = (c: ConfigurazioneDelCampo) => {
    onManuale(false);
    const i = scelta.configurazione === c.id && scelta.parte !== null ? scelta.parte : 0;
    onCambia(arrotonda(c.parti[i].area, m), { configurazione: c.id, parte: i });
  };

  return (
    <div className="space-y-2">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {tessera("intero", modo === "intero", "Campo intero", mini(), () => {
          onManuale(false);
          onCambia(null, { configurazione: null, parte: null });
        })}
        {perAllenamenti.map((c) =>
          tessera(c.id, conf?.id === c.id, c.nome, mini(<PartiCampo parti={c.parti} u={u} evidenzia={conf?.id === c.id ? scelta.parte : null} />), () => scegliConf(c)),
        )}
        {perPartite.length ? <span className="w-px shrink-0 self-stretch bg-slate-200" aria-hidden /> : null}
        {perPartite.map((c) =>
          tessera(c.id, conf?.id === c.id, `${c.nome} (partite)`, mini(<PartiCampo parti={c.parti} u={u} evidenzia={conf?.id === c.id ? scelta.parte : null} />), () => scegliConf(c)),
        )}
        {tessera(
          "manuale",
          modo === "manuale",
          "Manuale",
          <span className="flex h-16 w-10 items-center justify-center rounded border-2 border-dashed border-slate-300 text-xl">✏️</span>,
          () => {
            onManuale(true);
            onCambia(porzione, { configurazione: null, parte: null });
          },
        )}
      </div>

      {conf ? (
        <div className="flex flex-wrap gap-1">
          {conf.parti.map((p, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onCambia(arrotonda(p.area, m), { configurazione: conf.id, parte: i })}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold ${
                scelta.parte === i ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORI_PARTI[i % COLORI_PARTI.length] }} />
              {p.nome}
              <span className="font-normal opacity-70">{misuraTesto(p.area)}</span>
            </button>
          ))}
        </div>
      ) : null}
      {modo === "manuale" ? (
        <div className="flex flex-wrap gap-1">
          {porzioniPronte({ ...m, zone: undefined })
            .filter((p) => p.id !== "intero")
            .map((p) => {
              const r = arrotonda(p.r, m);
              const attivo = Boolean(porzione && porzione.x === r.x && porzione.y === r.y && porzione.w === r.w && porzione.h === r.h);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onCambia(r, { configurazione: null, parte: null })}
                  className={`rounded-full border px-2.5 py-1.5 text-xs font-semibold ${attivo ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}
                >
                  {p.nome}
                </button>
              );
            })}
        </div>
      ) : null}
      {!confs.length ? (
        <p className="text-[11px] text-slate-500">Questo campo non ha configurazioni: si creano nella pagina del campo (Società → Luoghi).</p>
      ) : null}
    </div>
  );
}
