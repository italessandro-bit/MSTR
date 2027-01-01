"use client";

import { useId, useRef, useState, type PointerEvent as EventoPuntatore } from "react";
import { CampoMetri, NostraParte, unitaVista } from "@/components/campo-metri";
import {
  PRESENZE,
  RUOLI_PREPARATORE,
  type ImpostazionePreparatore,
  type Occupazione,
  type Preparatore,
  type Presenza,
} from "@/lib/preparatore";
import { arrotonda, misuraTesto, orarioDopo, type Misure, type Rettangolo } from "@/lib/seduta";

const classiInput =
  "block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none";
const COLORI = ["#f97316", "#a855f7", "#0ea5e9", "#ec4899"];
const GIORNI = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

// Preparatore di un singolo allenamento. Invia "preparatore" come JSON.
export function EditorPreparatore({
  misure,
  porzione,
  durata,
  ora,
  iniziale,
}: {
  misure: Misure;
  porzione: Rettangolo | null;
  durata: number | null;
  ora: string | null;
  iniziale: Preparatore;
}) {
  const [p, setP] = useState<Preparatore>(iniziale);
  return (
    <div className="space-y-3">
      <input type="hidden" name="preparatore" value={JSON.stringify({ ...p, manuale: true })} />
      <SceltaPresenza valore={p.presenza} onChange={(presenza) => setP({ ...p, presenza })} />
      {p.presenza !== "no" ? (
        <EditorOccupazioni
          misure={misure}
          porzione={porzione}
          durata={durata}
          ora={ora}
          valore={p.occupazioni}
          onChange={(occupazioni) => setP({ ...p, occupazioni })}
        />
      ) : null}
    </div>
  );
}

// Impostazione del programma: presenza per giorno e occupazioni abituali.
// Invia "preparatore" come JSON.
export function EditorImpostazionePreparatore({
  misure,
  porzione,
  durata,
  ora,
  iniziale,
  giorni,
}: {
  misure: Misure;
  porzione: Rettangolo | null;
  durata: number | null;
  ora: string | null;
  iniziale: ImpostazionePreparatore;
  giorni?: number[]; // giorni del programma (se noti)
}) {
  const [imp, setImp] = useState<ImpostazionePreparatore>(iniziale);
  const elenco = giorni?.length ? giorni : [1, 2, 3, 4, 5, 6, 7];
  const ciclo: Presenza[] = ["da_definire", "si", "no"];
  return (
    <div className="space-y-3">
      <input type="hidden" name="preparatore" value={JSON.stringify(imp)} />
      <div>
        <p className="mb-1 text-xs text-slate-600">Tocca un giorno per cambiare: da definire → sì → no</p>
        <div className="flex flex-wrap gap-1.5">
          {elenco.map((g) => {
            const v = imp.giorni[String(g)] ?? "da_definire";
            return (
              <button
                key={g}
                type="button"
                onClick={() => {
                  const dopo = ciclo[(ciclo.indexOf(v) + 1) % ciclo.length];
                  const nuovi = { ...imp.giorni };
                  if (dopo === "da_definire") delete nuovi[String(g)];
                  else nuovi[String(g)] = dopo;
                  setImp({ ...imp, giorni: nuovi });
                }}
                className={`min-w-[3.4rem] rounded-xl border px-2 py-1.5 text-center text-xs font-bold ${
                  v === "si"
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : v === "no"
                      ? "border-slate-300 bg-slate-100 text-slate-400 line-through"
                      : "border-dashed border-slate-300 bg-white text-slate-600"
                }`}
              >
                {GIORNI[g - 1]}
                <span className="block text-[10px] font-semibold no-underline">{v === "si" ? "sì" : v === "no" ? "no" : "?"}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">Quando c&apos;è, di solito occupa</p>
        <EditorOccupazioni
          misure={misure}
          porzione={porzione}
          durata={durata}
          ora={ora}
          valore={imp.occupazioni}
          onChange={(occupazioni) => setImp({ ...imp, occupazioni })}
        />
      </div>
    </div>
  );
}

function SceltaPresenza({ valore, onChange }: { valore: Presenza; onChange: (p: Presenza) => void }) {
  return (
    <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1 text-sm font-bold">
      {PRESENZE.map((x) => (
        <button
          key={x.id}
          type="button"
          onClick={() => onChange(x.id)}
          className={`rounded-lg py-2 ${valore === x.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
        >
          {x.nome}
        </button>
      ))}
    </div>
  );
}

// Occupazioni del campo: chi, quale zona (disegnata sulla nostra porzione),
// per quanto tempo. Più occupazioni = zone diverse in momenti diversi.
function EditorOccupazioni({
  misure: m,
  porzione,
  durata,
  ora,
  valore,
  onChange,
}: {
  misure: Misure;
  porzione: Rettangolo | null;
  durata: number | null;
  ora: string | null;
  valore: Occupazione[];
  onChange: (o: Occupazione[]) => void;
}) {
  const [sel, setSel] = useState<number | null>(valore.length ? 0 : null);
  const [bozza, setBozza] = useState<Rettangolo | null>(null);
  const inizio = useRef<{ x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const idTratteggio = useId();
  // Il preparatore può stare anche fuori dalla nostra parte: si disegna sul
  // campo intero, con la nostra parte evidenziata
  const vista = { x: 0, y: 0, w: m.larghezza, h: m.lunghezza };
  const nostra = porzione ?? vista;
  const u = unitaVista(vista);

  const cambia = (i: number, campi: Partial<Occupazione>) => onChange(valore.map((o, j) => (j === i ? { ...o, ...campi } : o)));

  function punto(e: EventoPuntatore) {
    const el = svg.current;
    const ctm = el?.getScreenCTM();
    if (!el || !ctm) return null;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const q = pt.matrixTransform(ctm.inverse());
    return {
      x: Math.min(vista.x + vista.w, Math.max(vista.x, q.x)),
      y: Math.min(vista.y + vista.h, Math.max(vista.y, q.y)),
    };
  }

  // Zone pronte: il resto del campo (se è un rettangolo) e le metà della nostra parte
  const resto = restoDelCampo(nostra, vista);
  const pronte: { nome: string; r: Rettangolo }[] = [
    ...(resto ? [{ nome: "Fuori dalla nostra parte", r: resto }] : []),
    { nome: `Metà sinistra${porzione ? " (nostra)" : ""}`, r: { ...nostra, w: nostra.w / 2 } },
    { nome: `Metà destra${porzione ? " (nostra)" : ""}`, r: { ...nostra, x: nostra.x + nostra.w / 2, w: nostra.w / 2 } },
    { nome: `Metà alta${porzione ? " (nostra)" : ""}`, r: { ...nostra, h: nostra.h / 2 } },
    { nome: `Metà bassa${porzione ? " (nostra)" : ""}`, r: { ...nostra, y: nostra.y + nostra.h / 2, h: nostra.h / 2 } },
  ];
  const tempi: { nome: string; da: number | null; a: number | null }[] = [
    { nome: "Non definito", da: null, a: null },
    ...(durata
      ? [
          { nome: "Tutto l'allenamento", da: 0, a: durata },
          { nome: "Prima metà", da: 0, a: Math.round(durata / 2) },
          { nome: "Seconda metà", da: Math.round(durata / 2), a: durata },
        ]
      : []),
  ];

  return (
    <div className="space-y-2">
      <div className="mx-auto w-full max-w-xs">
        <CampoMetri
          misure={m}
          vista={vista}
          svgRef={svg}
          className="w-full rounded-2xl"
          onPointerDown={(e) => {
            if (sel === null) return;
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
            inizio.current = null;
            if (sel !== null && bozza && bozza.w >= 2 && bozza.h >= 2) cambia(sel, { area: arrotonda(bozza, m) });
            setBozza(null);
          }}
        >
          <defs>
            {COLORI.map((c, i) => (
              <pattern key={c} id={`${idTratteggio}-${i}`} width={u * 0.9} height={u * 0.9} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width={u * 0.9} height={u * 0.9} fill={c} fillOpacity={0.18} />
                <line x1={0} y1={0} x2={0} y2={u * 0.9} stroke={c} strokeWidth={u * 0.35} strokeOpacity={0.7} />
              </pattern>
            ))}
          </defs>
          {porzione ? <NostraParte porzione={porzione} misure={m} u={u} /> : null}
          {valore.map((o, i) =>
            o.area && !(bozza && sel === i) ? (
              <g key={i} opacity={sel === null || sel === i ? 1 : 0.5}>
                <rect
                  x={o.area.x}
                  y={o.area.y}
                  width={o.area.w}
                  height={o.area.h}
                  fill={`url(#${idTratteggio}-${i % COLORI.length})`}
                  stroke={COLORI[i % COLORI.length]}
                  strokeWidth={u * (sel === i ? 0.3 : 0.18)}
                />
                <circle cx={o.area.x + o.area.w / 2} cy={o.area.y + o.area.h / 2} r={u * 1.1} fill="#0f172a" stroke={COLORI[i % COLORI.length]} strokeWidth={u * 0.2} />
                <text x={o.area.x + o.area.w / 2} y={o.area.y + o.area.h / 2 + u * 0.45} textAnchor="middle" fontSize={u * 1.3} fontWeight={800} fill="white">
                  {i + 1}
                </text>
              </g>
            ) : null,
          )}
          {bozza ? <rect x={bozza.x} y={bozza.y} width={bozza.w} height={bozza.h} fill="#fde047" fillOpacity={0.25} stroke="#fde047" strokeWidth={u * 0.25} /> : null}
        </CampoMetri>
        <p className="mt-1 text-center text-[11px] text-slate-500">
          {porzione ? `In giallo la nostra parte (${misuraTesto(porzione)})` : "Usiamo tutto il campo"}
          {sel !== null ? ` · trascina per disegnare la zona ${sel + 1}` : ""}
        </p>
      </div>

      {valore.map((o, i) => (
        <div
          key={i}
          className={`rounded-xl border bg-white p-2.5 ${sel === i ? "border-emerald-600 ring-2 ring-emerald-600/20" : "border-slate-200"}`}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSel(sel === i ? null : i)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-white"
              style={{ boxShadow: `inset 0 0 0 2.5px ${COLORI[i % COLORI.length]}` }}
              aria-label={`Occupazione ${i + 1}`}
            >
              {i + 1}
            </button>
            <input
              value={o.chi}
              list="ruoli-preparatore"
              onChange={(e) => cambia(i, { chi: e.target.value })}
              onFocus={() => setSel(i)}
              placeholder="Chi (es. Preparatore atletico)"
              className={classiInput}
            />
            <button
              type="button"
              onClick={() => {
                onChange(valore.filter((_, j) => j !== i));
                setSel(null);
              }}
              className="h-8 w-8 shrink-0 rounded-lg border border-red-200 text-sm font-bold text-red-700"
              aria-label="Togli"
            >
              ✕
            </button>
          </div>
          <p className="mt-1.5 pl-9 text-xs text-slate-600">
            <b>Zona:</b> {o.area ? misuraTesto(o.area) : "non definita"} · <b>Tempo:</b>{" "}
            {o.da === null && o.a === null
              ? "non definito"
              : `${o.da !== null ? (ora ? orarioDopo(ora, o.da) : `${o.da}'`) : "inizio"}–${o.a !== null ? (ora ? orarioDopo(ora, o.a) : `${o.a}'`) : "fine"}`}
          </p>
          {sel === i ? (
            <div className="mt-2 space-y-2 pl-9">
              <div className="flex flex-wrap gap-1">
                <Piccolo attivo={!o.area} onClick={() => cambia(i, { area: null })}>
                  Zona non definita
                </Piccolo>
                {pronte.map((z) => (
                  <Piccolo key={z.nome} attivo={false} onClick={() => cambia(i, { area: arrotonda(z.r, m) })}>
                    {z.nome}
                  </Piccolo>
                ))}
              </div>
              <div className="flex flex-wrap gap-1">
                {tempi.map((t) => (
                  <Piccolo key={t.nome} attivo={o.da === t.da && o.a === t.a} onClick={() => cambia(i, { da: t.da, a: t.a })}>
                    {t.nome}
                  </Piccolo>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs text-slate-600">
                  Dal minuto
                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={o.da ?? ""}
                    onChange={(e) => cambia(i, { da: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })}
                    className={`${classiInput} mt-0.5`}
                  />
                </label>
                <label className="text-xs text-slate-600">
                  Al minuto
                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={o.a ?? ""}
                    onChange={(e) => cambia(i, { a: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })}
                    className={`${classiInput} mt-0.5`}
                  />
                </label>
              </div>
              <input value={o.nota} onChange={(e) => cambia(i, { nota: e.target.value })} placeholder="Nota (es. lavoro di forza con 4 ragazzi)" className={classiInput} />
            </div>
          ) : null}
        </div>
      ))}
      <datalist id="ruoli-preparatore">
        {RUOLI_PREPARATORE.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>
      {valore.length < 8 ? (
        <button
          type="button"
          onClick={() => {
            onChange([...valore, { chi: valore.at(-1)?.chi ?? "Preparatore atletico", area: null, da: null, a: null, nota: "" }]);
            setSel(valore.length);
          }}
          className="w-full rounded-xl border border-dashed border-slate-300 py-2.5 text-sm font-bold text-emerald-700"
        >
          + Occupazione del campo
        </button>
      ) : null}
      {valore.length === 0 ? (
        <p className="text-center text-xs text-slate-500">Nessuna occupazione: il campo resta tutto nostro (o non è ancora deciso).</p>
      ) : null}
    </div>
  );
}

function Piccolo({ attivo, onClick, children }: { attivo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${attivo ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}
    >
      {children}
    </button>
  );
}

// Se la nostra parte occupa tutta la larghezza o tutta la lunghezza e sta su
// un lato, il resto del campo è un rettangolo
function restoDelCampo(r: Rettangolo, c: Rettangolo): Rettangolo | null {
  const e = 0.5;
  const tuttaLarghezza = r.x <= e && r.x + r.w >= c.w - e;
  const tuttaLunghezza = r.y <= e && r.y + r.h >= c.h - e;
  if (tuttaLarghezza && tuttaLunghezza) return null;
  if (tuttaLarghezza) {
    if (r.y <= e) return { x: 0, y: r.y + r.h, w: c.w, h: c.h - r.y - r.h };
    if (r.y + r.h >= c.h - e) return { x: 0, y: 0, w: c.w, h: r.y };
  }
  if (tuttaLunghezza) {
    if (r.x <= e) return { x: r.x + r.w, y: 0, w: c.w - r.x - r.w, h: c.h };
    if (r.x + r.w >= c.w - e) return { x: 0, y: 0, w: r.x, h: c.h };
  }
  return null;
}
