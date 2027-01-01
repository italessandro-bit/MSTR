"use client";

import { useState } from "react";
import { CampoMetri } from "@/components/campo-metri";
import {
  ASPETTI,
  FONDI,
  NOMI_ASPETTO,
  NOMI_FONDO,
  NOMI_LINEE,
  TIPI_LINEE,
  aspettoAutomatico,
  formatoDi,
  leggiAspetto,
  leggiFondo,
  leggiLinee,
  lineeAutomatiche,
} from "@/lib/disegno-campo";
import { misureDefault, type Confini } from "@/lib/seduta";

const classi = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900";

type Iniziale = {
  formato: number | null;
  lunghezza: number | null;
  larghezza: number | null;
  fondo: string | null;
  linee: string | null;
  aspetto: string | null;
  confini: Confini | null;
};

// Caratteristiche del campo con l'anteprima di come apparirà: formato,
// misure, fondo, tipo di linee e aspetto del fondo (automatici ma
// modificabili), cosa c'è attorno a ogni lato
export function ConfigurazioneCampo({ iniziale }: { iniziale: Iniziale }) {
  const [formato, setFormato] = useState(iniziale.formato ? String(iniziale.formato) : "");
  const [lung, setLung] = useState(iniziale.lunghezza ? String(iniziale.lunghezza) : "");
  const [larg, setLarg] = useState(iniziale.larghezza ? String(iniziale.larghezza) : "");
  const [fondo, setFondo] = useState(iniziale.fondo ?? "");
  const [linee, setLinee] = useState(iniziale.linee ?? "");
  const [aspetto, setAspetto] = useState(iniziale.aspetto ?? "");
  const [c, setC] = useState<Confini>(iniziale.confini ?? {});

  const d = misureDefault(formato ? Number(formato) : null);
  const num = (v: string, min: number, max: number) => {
    const n = Number(v.replace(",", "."));
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  };
  const lunghezza = num(lung, 10, 130) ?? d.lunghezza;
  const larghezza = num(larg, 5, 100) ?? d.larghezza;
  const lineeAuto = lineeAutomatiche(formatoDi(formato ? Number(formato) : null, lunghezza));
  const aspettoAuto = aspettoAutomatico(leggiFondo(fondo));
  const misure = {
    lunghezza,
    larghezza,
    fondo: leggiFondo(fondo),
    formato: formato ? Number(formato) : null,
    linee: leggiLinee(linee),
    aspetto: leggiAspetto(aspetto),
    confini: c,
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium text-slate-700">
          Formato massimo
          <select name="formato_massimo" value={formato} onChange={(e) => setFormato(e.target.value)} className={classi}>
            <option value="">—</option>
            {[11, 9, 7, 5].map((n) => (
              <option key={n} value={n}>
                {n} contro {n}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Fondo
          <select name="fondo" value={fondo} onChange={(e) => setFondo(e.target.value)} className={classi}>
            <option value="">—</option>
            {FONDI.map((f) => (
              <option key={f} value={f}>
                {NOMI_FONDO[f]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm font-medium text-slate-700">
          Lunghezza (m)
          <input name="lunghezza_m" inputMode="decimal" value={lung} onChange={(e) => setLung(e.target.value)} placeholder={`${d.lunghezza}`} className={classi} />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Larghezza (m)
          <input name="larghezza_m" inputMode="decimal" value={larg} onChange={(e) => setLarg(e.target.value)} placeholder={`${d.larghezza}`} className={classi} />
        </label>
      </div>
      <p className="-mt-1 text-xs text-slate-500">
        Le misure servono per disegnare gli esercizi in scala. Se mancano si usano quelle tipiche del formato.
      </p>

      <fieldset className="rounded-xl border border-slate-200 bg-slate-50 p-3">
        <legend className="px-1 text-sm font-medium text-slate-700">Come si disegna</legend>
        <p className="mb-2 text-xs text-slate-500">Impostati in automatico da formato e fondo; cambiali se il campo è diverso.</p>
        <label className="block text-xs font-medium text-slate-600">
          Linee
          <select name="linee" value={linee} onChange={(e) => setLinee(e.target.value)} className={`${classi} text-sm`}>
            <option value="">Automatiche: {NOMI_LINEE[lineeAuto]}</option>
            {TIPI_LINEE.map((t) => (
              <option key={t} value={t}>
                {NOMI_LINEE[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-2 block text-xs font-medium text-slate-600">
          Aspetto del fondo
          <select name="aspetto" value={aspetto} onChange={(e) => setAspetto(e.target.value)} className={`${classi} text-sm`}>
            <option value="">Automatico: {NOMI_ASPETTO[aspettoAuto]}</option>
            {ASPETTI.map((a) => (
              <option key={a} value={a}>
                {NOMI_ASPETTO[a]}
              </option>
            ))}
          </select>
        </label>
      </fieldset>

      <fieldset className="rounded-xl border border-slate-200 bg-slate-50 p-3">
        <legend className="px-1 text-sm font-medium text-slate-700">Cosa c&apos;è attorno</legend>
        <p className="mb-2 text-xs text-slate-500">Per ogni lato, cosa confina col campo (es. Campo 2, recinzione, spogliatoi, parcheggio).</p>
        <Lato nome="confine_alto" etichetta="Dietro la porta in alto" valore={c.alto} onChange={(v) => setC({ ...c, alto: v })} />
        <div className="my-2 grid grid-cols-[1fr_8.5rem_1fr] items-center gap-2">
          <Lato nome="confine_sinistra" etichetta="A sinistra" valore={c.sinistra} onChange={(v) => setC({ ...c, sinistra: v })} />
          <CampoMetri misure={misure} mostraConfini className="w-full rounded-xl" />
          <Lato nome="confine_destra" etichetta="A destra" valore={c.destra} onChange={(v) => setC({ ...c, destra: v })} />
        </div>
        <Lato nome="confine_basso" etichetta="Dietro la porta in basso" valore={c.basso} onChange={(v) => setC({ ...c, basso: v })} />
      </fieldset>
    </div>
  );
}

function Lato({ nome, etichetta, valore, onChange }: { nome: string; etichetta: string; valore?: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-xs font-medium text-slate-600">
      {etichetta}
      <input
        name={nome}
        value={valore ?? ""}
        maxLength={60}
        onChange={(e) => onChange(e.target.value)}
        placeholder="—"
        className="mt-0.5 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
      />
    </label>
  );
}
