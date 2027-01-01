"use client";

import { useState } from "react";
import { CampoMetri, PartiCampo, unitaVista } from "@/components/campo-metri";
import { leggiConfigurazione, type Parte } from "@/lib/configurazioni";
import { formatoDi } from "@/lib/disegno-campo";
import type { CampoConLuogo } from "@/lib/luoghi";
import { misuraTesto, misureCampo, type Misure } from "@/lib/seduta";

type Opzione = {
  chiave: string;
  campo: CampoConLuogo;
  misure: Misure;
  configurazione: { id: string; nome: string; parti: Parte[] } | null;
  parte: number | null;
  formato: number;
  area: Parte["area"] | null;
};

// Dove si gioca una partita: casa o trasferta, quanti per parte e, in casa,
// campo, configurazione e parte. Prima le scelte adatte al formato, poi le
// altre. Invia in_casa, giocatori_per_parte, luogo, campo, configurazione, parte.
export function LuogoPartita({
  campi,
  valori,
}: {
  campi: CampoConLuogo[];
  valori: {
    in_casa?: boolean;
    giocatori_per_parte?: number;
    luogo?: string | null;
    campo_id?: string | null;
    configurazione_id?: string | null;
    parte?: number | null;
  };
}) {
  const [casa, setCasa] = useState(valori.in_casa !== false);
  const [giocatori, setGiocatori] = useState(valori.giocatori_per_parte ?? 11);
  const opzioni: Opzione[] = campi.flatMap((c) => {
    const m = misureCampo(c);
    const confs = (c.configurazione_campo ?? []).filter((x) => x.uso === "partita").map((x) => ({ id: x.id, ...leggiConfigurazione(x, m) }));
    const intero: Opzione = { chiave: `${c.id}`, campo: c, misure: m, configurazione: null, parte: null, formato: formatoDi(c.formato_massimo, m.lunghezza), area: null };
    const daConf = confs.flatMap((k) =>
      k.parti.map((p, i) => ({
        chiave: `${c.id}|${k.id}|${i}`,
        campo: c,
        misure: m,
        configurazione: { id: k.id, nome: k.nome, parti: k.parti },
        parte: i,
        formato: p.formato ?? formatoDi(c.formato_massimo, m.lunghezza),
        area: p.area,
      })),
    );
    return daConf.length ? daConf : [intero];
  });
  const chiaveIniziale = valori.campo_id
    ? opzioni.find((o) => o.campo.id === valori.campo_id && (o.configurazione?.id ?? null) === (valori.configurazione_id ?? null) && o.parte === (valori.parte ?? null))?.chiave ??
      opzioni.find((o) => o.campo.id === valori.campo_id)?.chiave ??
      ""
    : "";
  const [scelta, setScelta] = useState(chiaveIniziale);
  const scelto = opzioni.find((o) => o.chiave === scelta) ?? null;
  const adatte = opzioni.filter((o) => o.formato === giocatori);
  const altre = opzioni.filter((o) => o.formato !== giocatori);

  return (
    <div className="space-y-3">
      <input type="hidden" name="in_casa" value={casa ? "casa" : "trasferta"} />
      <input type="hidden" name="giocatori_per_parte" value={giocatori} />
      <input type="hidden" name="campo" value={casa && scelto ? scelto.campo.id : ""} />
      <input type="hidden" name="configurazione" value={casa && scelto?.configurazione ? scelto.configurazione.id : ""} />
      <input type="hidden" name="parte" value={casa && scelto?.parte !== null && scelto?.parte !== undefined ? scelto.parte : ""} />

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 text-sm font-bold">
        {[
          { v: true, t: "🏠 In casa" },
          { v: false, t: "✈️ In trasferta" },
        ].map((x) => (
          <button
            key={String(x.v)}
            type="button"
            onClick={() => setCasa(x.v)}
            className={`rounded-lg py-2 ${casa === x.v ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            {x.t}
          </button>
        ))}
      </div>

      <div>
        <p className="text-sm font-medium text-slate-700">Si gioca a</p>
        <div className="mt-1 flex items-center gap-1.5">
          {[5, 7, 9, 11].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setGiocatori(n)}
              className={`h-11 min-w-11 flex-1 rounded-xl border text-sm font-bold ${giocatori === n ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}
            >
              {n}
            </button>
          ))}
          <input
            type="number"
            min={3}
            max={11}
            value={giocatori}
            onChange={(e) => setGiocatori(Math.max(3, Math.min(11, Number(e.target.value) || 3)))}
            className="h-11 w-16 rounded-xl border border-slate-300 bg-white px-2 text-center text-base text-slate-900"
            aria-label="Giocatori per squadra"
          />
        </div>
      </div>

      {casa ? (
        <div>
          <p className="text-sm font-medium text-slate-700">Campo</p>
          {adatte.length ? (
            <>
              <p className="mb-1 text-xs text-slate-500">Adatti per giocare a {giocatori}</p>
              <Griglia opzioni={adatte} scelta={scelta} onScegli={setScelta} />
            </>
          ) : (
            <p className="mb-1 text-xs text-amber-700">Nessun campo o configurazione a {giocatori}: scegli tra gli altri.</p>
          )}
          {altre.length ? (
            <details className="mt-2 rounded-xl border border-slate-200 bg-white" open={!adatte.length || Boolean(scelto && scelto.formato !== giocatori)}>
              <summary className="cursor-pointer list-none px-3 py-2 text-sm font-semibold text-slate-600">Altri campi e configurazioni ({altre.length})</summary>
              <div className="border-t border-slate-100 p-2">
                <Griglia opzioni={altre} scelta={scelta} onScegli={setScelta} />
              </div>
            </details>
          ) : null}
          {scelta ? (
            <button type="button" onClick={() => setScelta("")} className="mt-2 text-xs font-semibold text-slate-500 underline">
              Non indicare il campo
            </button>
          ) : null}
        </div>
      ) : (
        <label className="block text-sm font-medium text-slate-700">
          Campo
          <input
            name="luogo"
            defaultValue={valori.luogo ?? ""}
            placeholder="Nome o indirizzo del campo (facoltativo)"
            className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900"
          />
        </label>
      )}
    </div>
  );
}

function Griglia({ opzioni, scelta, onScegli }: { opzioni: Opzione[]; scelta: string; onScegli: (k: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {opzioni.map((o) => {
        const attiva = o.chiave === scelta;
        const u = unitaVista({ x: 0, y: 0, w: o.misure.larghezza, h: o.misure.lunghezza });
        const parte = o.configurazione && o.parte !== null ? o.configurazione.parti[o.parte] : null;
        return (
          <button
            key={o.chiave}
            type="button"
            onClick={() => onScegli(o.chiave)}
            aria-pressed={attiva}
            className={`relative flex items-center gap-2 rounded-xl border-2 bg-white p-1.5 text-left ${attiva ? "border-emerald-600 ring-2 ring-emerald-600/20" : "border-slate-200"}`}
          >
            <CampoMetri misure={o.misure} className="w-12 shrink-0 rounded">
              {o.configurazione ? <PartiCampo parti={o.configurazione.parti} u={u} evidenzia={o.parte} /> : null}
            </CampoMetri>
            <span className="min-w-0 text-[11px] leading-tight">
              <span className="block font-bold text-slate-900">
                {o.campo.luogo?.nome ? `${o.campo.luogo.nome} – ` : ""}
                {o.campo.nome}
              </span>
              {parte ? (
                <>
                  <span className="block text-slate-600">{o.configurazione!.nome}</span>
                  <span className="block font-semibold text-slate-800">
                    {parte.nome} · a {o.formato}
                  </span>
                  <span className="block text-slate-500">{misuraTesto(parte.area)}</span>
                </>
              ) : (
                <span className="block text-slate-600">Campo intero · a {o.formato}</span>
              )}
            </span>
            {attiva ? <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] text-white">✓</span> : null}
          </button>
        );
      })}
    </div>
  );
}
