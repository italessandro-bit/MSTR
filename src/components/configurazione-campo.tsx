"use client";

import { useState } from "react";
import { CampoMetri } from "@/components/campo-metri";
import {
  ASPETTI,
  COLORI_INDOOR,
  DESCRIZIONE_ASPETTO,
  NOMI_LINEE,
  TIPI_LINEE,
  aspettoAutomatico,
  fondoDaAspetto,
  formatoDi,
  leggiColore,
  leggiFondo,
  leggiLinee,
  lineeAutomatiche,
  type Aspetto,
  type TipoLinee,
} from "@/lib/disegno-campo";
import { misureDefault, type Confini, type LatoCampo, type Misure } from "@/lib/seduta";

const classi = "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900";

type Iniziale = {
  formato: number | null;
  lunghezza: number | null;
  larghezza: number | null;
  fondo: string | null;
  linee: string | null;
  aspetto: string | null;
  colore: string | null;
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
  const [colore, setColore] = useState<string | null>(leggiColore(iniziale.colore));
  const [c, setC] = useState<Confini>(iniziale.confini ?? {});

  const d = misureDefault(formato ? Number(formato) : null);
  const num = (v: string, min: number, max: number) => {
    const n = Number(v.replace(",", "."));
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  };
  const lunghezza = num(lung, 10, 130) ?? d.lunghezza;
  const larghezza = num(larg, 5, 100) ?? d.larghezza;
  const lineeAuto = lineeAutomatiche(formatoDi(formato ? Number(formato) : null, lunghezza));
  // Il fondo si sceglie per aspetto; un aspetto scelto a mano in passato resta
  // finché non si cambia fondo
  const [aspettoScelto, setAspettoScelto] = useState(iniziale.aspetto ?? "");
  const aspetto: Aspetto = (aspettoScelto as Aspetto) || aspettoAutomatico(leggiFondo(fondo));
  const lineeEffettive: TipoLinee = leggiLinee(linee) ?? lineeAuto;
  const misure: Misure = {
    lunghezza,
    larghezza,
    fondo: leggiFondo(fondo),
    formato: formato ? Number(formato) : null,
    linee: lineeEffettive,
    aspetto,
    colore: aspetto === "palestra" ? colore : null,
    confini: c,
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3">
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

      <input type="hidden" name="fondo" value={fondo} />
      <input type="hidden" name="aspetto" value={aspettoScelto} />
      <input type="hidden" name="linee" value={linee} />
      <input type="hidden" name="colore" value={aspetto === "palestra" ? (colore ?? "") : ""} />

      <div>
        <p className="text-sm font-medium text-slate-700">Fondo</p>
        <div className="mt-1 grid grid-cols-3 gap-2">
          {ASPETTI.map((a) => (
            <Tessera
              key={a}
              attiva={Boolean(fondo) && aspetto === a}
              onClick={() => {
                setFondo(fondoDaAspetto(a));
                setAspettoScelto("");
              }}
              misure={{ ...misure, aspetto: a, colore: a === "palestra" ? colore : null, confini: null }}
              testo={DESCRIZIONE_ASPETTO[a]}
            />
          ))}
        </div>
        {aspetto === "palestra" && fondo ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-50 p-2">
            <span className="mr-1 text-xs font-medium text-slate-600">Colore</span>
            {COLORI_INDOOR.map((x) => (
              <button
                key={x.nome}
                type="button"
                onClick={() => setColore(x.colore)}
                aria-label={x.nome}
                title={x.nome}
                className={`h-8 w-8 rounded-full border-2 ${colore === x.colore ? "border-slate-900 ring-2 ring-slate-900/20" : "border-white shadow"}`}
                style={{ background: x.colore ?? "repeating-linear-gradient(90deg,#d4a062 0 6px,#c28f52 6px 7px)" }}
              />
            ))}
            <label className="ml-1 flex items-center gap-1 text-xs text-slate-600">
              altro
              <input type="color" value={colore ?? "#2563eb"} onChange={(e) => setColore(e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-slate-300" />
            </label>
          </div>
        ) : null}
      </div>

      <div>
        <p className="text-sm font-medium text-slate-700">Linee</p>
        <p className="text-xs text-slate-500">
          Quella con &quot;auto&quot; è la scelta automatica per il formato; tocca un altro tipo se il campo è segnato diversamente.
        </p>
        <div className="mt-1 grid grid-cols-4 gap-2">
          {TIPI_LINEE.map((t) => (
            <Tessera
              key={t}
              attiva={lineeEffettive === t}
              onClick={() => setLinee(t === lineeAuto ? "" : t)}
              misure={{ ...misure, linee: t, confini: null }}
              testo={NOMI_LINEE[t]}
              auto={t === lineeAuto}
              piccola
            />
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
        <p className="text-sm font-medium text-slate-700">Cosa c&apos;è attorno</p>
        <p className="mb-2 text-xs text-slate-500">Tocca un lato per scrivere cosa confina col campo (es. Campo 2, recinzione, spogliatoi).</p>
        <CampoConConfini misure={misure} confini={c} onChange={setC} />
        <p className="mt-2 text-center text-[11px] text-slate-500">
          {lunghezza} × {larghezza} m
        </p>
      </div>
    </div>
  );
}

// Campo grande al centro; su ogni lato la scritta di cosa confina, che si
// tocca per modificarla. Invia confine_alto, confine_basso, confine_sinistra,
// confine_destra.
function CampoConConfini({ misure, confini, onChange }: { misure: Misure; confini: Confini; onChange: (c: Confini) => void }) {
  const [aperto, setAperto] = useState<LatoCampo | null>(null);
  // Alto al massimo ~22rem, largo al massimo ~15rem, con le proporzioni vere
  const larghezza = Math.min(15, (22 * misure.larghezza) / misure.lunghezza);
  const lato = (l: LatoCampo, verticale: "sx" | "dx" | null) => (
    <Confine
      valore={confini[l] ?? ""}
      aperto={aperto === l}
      onApri={() => setAperto(l)}
      onChiudi={() => setAperto(null)}
      onChange={(v) => onChange({ ...confini, [l]: v })}
      verticale={verticale}
      nome={`confine_${l}`}
    />
  );
  return (
    <div className="grid grid-cols-[2.5rem_auto_2.5rem] grid-rows-[auto_auto_auto] items-stretch justify-center gap-1.5">
      <div />
      {lato("alto", null)}
      <div />
      {lato("sinistra", "sx")}
      <CampoMetri misure={{ ...misure, confini: null }} className="rounded-xl" style={{ width: `${larghezza}rem` }} />
      {lato("destra", "dx")}
      <div />
      {lato("basso", null)}
      <div />
    </div>
  );
}

function Confine({
  valore,
  aperto,
  onApri,
  onChiudi,
  onChange,
  verticale,
  nome,
}: {
  valore: string;
  aperto: boolean;
  onApri: () => void;
  onChiudi: () => void;
  onChange: (v: string) => void;
  verticale: "sx" | "dx" | null;
  nome: string;
}) {
  return (
    <div className={`relative flex items-center justify-center ${verticale ? "min-h-0" : ""}`}>
      <input type="hidden" name={nome} value={valore} />
      <button
        type="button"
        onClick={onApri}
        className={`flex items-center justify-center rounded-lg border border-dashed px-2 py-1.5 text-sm font-semibold ${
          valore ? "border-slate-300 bg-white text-slate-800" : "border-slate-300 text-slate-400"
        } ${verticale ? "absolute inset-0" : "w-full"}`}
        style={verticale ? { writingMode: "vertical-rl", transform: verticale === "sx" ? "rotate(180deg)" : undefined } : undefined}
      >
        {valore || "+ cosa c'è qui"}
      </button>
      {aperto ? (
        <div className="absolute left-1/2 top-1/2 z-10 w-56 -translate-x-1/2 -translate-y-1/2 rounded-xl border border-slate-300 bg-white p-2 shadow-lg">
          <input
            autoFocus
            value={valore}
            maxLength={60}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onChiudi}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") {
                e.preventDefault();
                onChiudi();
              }
            }}
            placeholder="Es. Campo 2"
            className="block w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
          />
          <p className="mt-1 text-[10px] text-slate-500">Invio per confermare</p>
        </div>
      ) : null}
    </div>
  );
}

function Tessera({
  attiva,
  onClick,
  misure,
  testo,
  auto = false,
  piccola = false,
}: {
  attiva: boolean;
  onClick: () => void;
  misure: Misure;
  testo: string;
  auto?: boolean;
  piccola?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={attiva}
      className={`relative flex flex-col items-center rounded-xl border-2 bg-white p-1.5 text-center ${attiva ? "border-emerald-600 ring-2 ring-emerald-600/20" : "border-slate-200"}`}
    >
      <span className="flex h-24 w-full items-center justify-center">
        <CampoMetri misure={misure} className="max-h-full max-w-full rounded" style={{ height: "100%", width: "auto" }} />
      </span>
      <span className={`mt-1 leading-tight ${piccola ? "text-[10px]" : "text-xs font-semibold"} ${attiva ? "text-emerald-800" : "text-slate-700"}`}>{testo}</span>
      {auto ? <span className="absolute right-1 top-1 rounded bg-slate-900 px-1 text-[9px] font-bold text-white">auto</span> : null}
      {attiva ? <span className="absolute left-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] text-white">✓</span> : null}
    </button>
  );
}
