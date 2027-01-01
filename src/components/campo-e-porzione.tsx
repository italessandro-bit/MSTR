"use client";

import { useRef, useState, type PointerEvent as EventoPuntatore } from "react";
import { CampoMetri, NostraParte, PartiCampo, unitaVista } from "@/components/campo-metri";
import { NESSUNA_SCELTA, parteSotto, SceltaParteCampo, statoScelta, type SceltaParte } from "@/components/scelta-parte";
import type { CampoConLuogo } from "@/lib/luoghi";
import { arrotonda, misureCampo, misuraTesto, nomeParte, type Rettangolo } from "@/lib/seduta";

const classiSelect = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900";

// Campo e parte di campo di un allenamento: tutto il campo, una parte di
// una configurazione del campo o una parte disegnata a mano.
// Invia "campo", "porzione", "configurazione" e "parte".
export function CampoEPorzioneClient({
  campi,
  valore,
  porzione: porzioneIniziale,
  scelta: sceltaIniziale,
}: {
  campi: CampoConLuogo[];
  valore: string | null;
  porzione: Rettangolo | null;
  scelta?: SceltaParte;
}) {
  const [campoId, setCampoId] = useState(valore ?? (campi.length === 1 ? campi[0].id : ""));
  const [porzione, setPorzione] = useState<Rettangolo | null>(porzioneIniziale);
  const [scelta, setScelta] = useState<SceltaParte>(sceltaIniziale ?? NESSUNA_SCELTA);
  const [manuale, setManuale] = useState(false);
  const [aperto, setAperto] = useState(false);
  const scelto = campi.find((c) => c.id === campoId) ?? null;
  const m = misureCampo(scelto);
  const u = unitaVista({ x: 0, y: 0, w: m.larghezza, h: m.lunghezza });
  const { conf } = statoScelta(m, porzione, scelta, manuale);
  const perLuogo = new Map<string, { nome: string; campi: CampoConLuogo[] }>();
  for (const c of campi) {
    const k = c.luogo?.id ?? "-";
    const g = perLuogo.get(k) ?? { nome: c.luogo?.nome ?? "Senza luogo", campi: [] };
    g.campi.push(c);
    perLuogo.set(k, g);
  }
  const cambia = (r: Rettangolo | null, sc: SceltaParte) => {
    setPorzione(r);
    setScelta(sc);
  };

  // sul campo: tocco = parte della configurazione, trascinamento = a mano
  const svg = useRef<SVGSVGElement>(null);
  const inizio = useRef<{ x: number; y: number } | null>(null);
  const [bozza, setBozza] = useState<Rettangolo | null>(null);
  function punto(e: EventoPuntatore) {
    const ctm = svg.current?.getScreenCTM();
    if (!svg.current || !ctm) return null;
    const pt = svg.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const q = pt.matrixTransform(ctm.inverse());
    return { x: Math.min(m.larghezza, Math.max(0, q.x)), y: Math.min(m.lunghezza, Math.max(0, q.y)) };
  }

  const riassunto = porzione ? (nomeParte(m, scelta.configurazione, scelta.parte) ?? `A mano, ${misuraTesto(porzione)}`) : "Campo intero";

  return (
    <div className="space-y-2">
      <input type="hidden" name="porzione" value={JSON.stringify(porzione)} />
      <input type="hidden" name="configurazione" value={porzione && conf ? conf.id : ""} />
      <input type="hidden" name="parte" value={porzione && conf && scelta.parte !== null ? scelta.parte : ""} />
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Luogo e campo</span>
        <select
          name="campo"
          required
          value={campoId}
          onChange={(e) => {
            setCampoId(e.target.value);
            // la parte scelta apparteneva all'altro campo
            cambia(null, NESSUNA_SCELTA);
            setManuale(false);
          }}
          className={classiSelect}
        >
          <option value="" disabled>
            Scegli…
          </option>
          {[...perLuogo.values()].map((g) => (
            <optgroup key={g.nome} label={g.nome}>
              {g.campi.map((c) => (
                <option key={c.id} value={c.id}>
                  {g.nome} – {c.nome}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {campoId ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <button type="button" onClick={() => setAperto((a) => !a)} className="flex w-full items-center justify-between gap-2 text-left text-sm">
            <span className="font-medium text-slate-700">Parte di campo</span>
            <span className="truncate text-slate-500">{aperto ? "Chiudi ▴" : `${riassunto} ▾`}</span>
          </button>
          {aperto ? (
            <div className="mt-2 space-y-2">
              <SceltaParteCampo misure={m} porzione={porzione} scelta={scelta} manuale={manuale} onManuale={setManuale} onCambia={cambia} />
              <div className="mx-auto w-full max-w-[15rem]">
                <CampoMetri
                  mostraConfini
                  misure={m}
                  svgRef={svg}
                  className="w-full rounded-xl"
                  onPointerDown={(e) => {
                    const q = punto(e);
                    if (!q) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    inizio.current = q;
                    setBozza({ ...q, w: 0, h: 0 });
                  }}
                  onPointerMove={(e) => {
                    const a = inizio.current;
                    const q = punto(e);
                    if (!a || !q) return;
                    setBozza({ x: Math.min(a.x, q.x), y: Math.min(a.y, q.y), w: Math.abs(q.x - a.x), h: Math.abs(q.y - a.y) });
                  }}
                  onPointerUp={() => {
                    const a = inizio.current;
                    inizio.current = null;
                    if (bozza && bozza.w >= 2 && bozza.h >= 2) {
                      setManuale(true);
                      cambia(arrotonda(bozza, m), NESSUNA_SCELTA);
                    } else if (a && conf) {
                      const i = parteSotto(conf, a);
                      if (i !== null) cambia(arrotonda(conf.parti[i].area, m), { configurazione: conf.id, parte: i });
                    }
                    setBozza(null);
                  }}
                >
                  {porzione && !bozza ? <NostraParte porzione={porzione} misure={m} u={u} /> : null}
                  {conf && !bozza ? <PartiCampo parti={conf.parti} u={u} evidenzia={scelta.parte} /> : null}
                  {bozza ? <rect x={bozza.x} y={bozza.y} width={bozza.w} height={bozza.h} fill="#fde047" fillOpacity={0.3} stroke="#fde047" strokeWidth={u * 0.3} /> : null}
                </CampoMetri>
              </div>
              <p className="text-center text-[11px] text-slate-500">
                {conf ? "Tocca una parte per sceglierla · trascina per disegnarla a mano" : "Trascina sul campo per disegnare la parte a mano"}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
