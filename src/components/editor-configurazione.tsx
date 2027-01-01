"use client";

import { useRef, useState, type PointerEvent as EventoPuntatore } from "react";
import { CampoMetri, PartiCampo, unitaVista } from "@/components/campo-metri";
import {
  COLORI_PARTI,
  MAX_PARTI,
  MISURE_FORMATO,
  NOMI_USO,
  type Configurazione,
  type Orientamento,
  type Parte,
  type Uso,
} from "@/lib/configurazioni";
import { misuraTesto, type Misure, type Rettangolo } from "@/lib/seduta";

const classiInput = "block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900";
const r1 = (n: number) => Math.round(n * 10) / 10;

// Configurazione di un campo, tutta sul campo: le parti si disegnano
// trascinando (o si spostano trascinandole) e le misure si possono anche
// scrivere. Invia "nome", "uso" e "parti" (JSON).
export function EditorConfigurazione({
  misure: m,
  iniziale,
  modelli,
}: {
  misure: Misure;
  iniziale: Configurazione | null;
  modelli?: Configurazione[]; // per una nuova configurazione: da dove partire
}) {
  const [conf, setConf] = useState<Configurazione | null>(iniziale);
  const [sel, setSel] = useState<number | null>(iniziale?.parti.length ? 0 : null);

  if (!conf) {
    return (
      <SceltaModello
        misure={m}
        modelli={modelli ?? []}
        onScegli={(c) => {
          setConf(structuredClone(c));
          setSel(c.parti.length ? 0 : null);
        }}
      />
    );
  }
  return <Editor misure={m} conf={conf} setConf={setConf} sel={sel} setSel={setSel} onCambiaModello={modelli ? () => setConf(null) : undefined} />;
}

function SceltaModello({ misure, modelli, onScegli }: { misure: Misure; modelli: Configurazione[]; onScegli: (c: Configurazione) => void }) {
  const gruppi: Uso[] = ["allenamento", "partita"];
  return (
    <div className="space-y-3">
      {gruppi.map((uso) => (
        <div key={uso}>
          <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">{NOMI_USO[uso]}</p>
          <div className="grid grid-cols-3 gap-2">
            {[...modelli.filter((x) => x.uso === uso), { nome: "Libera", uso, parti: [] } as Configurazione].map((c) => (
              <button
                key={c.nome}
                type="button"
                onClick={() => onScegli(c)}
                className="flex flex-col items-center rounded-xl border-2 border-slate-200 bg-white p-1.5 text-center hover:border-emerald-500"
              >
                <span className="flex h-24 w-full items-center justify-center">
                  <CampoMetri misure={misure} className="rounded" style={{ height: "100%", width: "auto" }}>
                    <PartiCampo parti={c.parti} u={unitaVista({ x: 0, y: 0, w: misure.larghezza, h: misure.lunghezza })} />
                  </CampoMetri>
                </span>
                <span className="mt-1 text-[11px] font-semibold leading-tight text-slate-700">{c.nome}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Editor({
  misure: m,
  conf,
  setConf,
  sel,
  setSel,
  onCambiaModello,
}: {
  misure: Misure;
  conf: Configurazione;
  setConf: (c: Configurazione) => void;
  sel: number | null;
  setSel: (i: number | null) => void;
  onCambiaModello?: () => void;
}) {
  const intero = { x: 0, y: 0, w: m.larghezza, h: m.lunghezza };
  const u = unitaVista(intero);
  const svg = useRef<SVGSVGElement>(null);
  const gesto = useRef<{ tipo: "disegna" | "sposta"; da: { x: number; y: number }; area: Rettangolo } | null>(null);
  const [bozza, setBozza] = useState<Rettangolo | null>(null);

  const dentro = (r: Rettangolo): Rettangolo => {
    const w = Math.min(r.w, m.larghezza);
    const h = Math.min(r.h, m.lunghezza);
    return { x: Math.min(Math.max(0, r.x), m.larghezza - w), y: Math.min(Math.max(0, r.y), m.lunghezza - h), w, h };
  };
  const arr = (r: Rettangolo): Rettangolo => ({ x: r1(r.x), y: r1(r.y), w: r1(r.w), h: r1(r.h) });
  const cambiaParte = (i: number, campi: Partial<Parte>) => setConf({ ...conf, parti: conf.parti.map((p, j) => (j === i ? { ...p, ...campi } : p)) });
  const nuovaParte = (area: Rettangolo): Parte => ({
    nome: conf.uso === "partita" ? `Campo ${conf.parti.length + 1}` : `Zona ${conf.parti.length + 1}`,
    area,
    formato: conf.uso === "partita" ? 7 : null,
    orientamento: area.w > area.h ? "orizzontale" : "verticale",
  });

  function punto(e: EventoPuntatore) {
    const ctm = svg.current?.getScreenCTM();
    if (!svg.current || !ctm) return null;
    const pt = svg.current.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const q = pt.matrixTransform(ctm.inverse());
    return { x: Math.min(m.larghezza, Math.max(0, q.x)), y: Math.min(m.lunghezza, Math.max(0, q.y)) };
  }

  // Tipiche: le misure del formato, centrate dove sta la parte
  function misureTipiche(i: number) {
    const p = conf.parti[i];
    const t = MISURE_FORMATO[p.formato ?? 7] ?? MISURE_FORMATO[7];
    const w = p.orientamento === "verticale" ? t.w : t.l;
    const h = p.orientamento === "verticale" ? t.l : t.w;
    const cx = p.area.x + p.area.w / 2;
    const cy = p.area.y + p.area.h / 2;
    cambiaParte(i, { area: arr(dentro({ x: cx - w / 2, y: cy - h / 2, w, h })) });
  }
  function scriviMisura(i: number, lato: "w" | "h", v: string) {
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || n < 1) return;
    const a = conf.parti[i].area;
    const nuova = { ...a, [lato]: n };
    // resta centrata dove era
    nuova.x = a.x + (a.w - nuova.w) / 2;
    nuova.y = a.y + (a.h - nuova.h) / 2;
    cambiaParte(i, { area: arr(dentro(nuova)) });
  }

  return (
    <div className="space-y-3">
      <input type="hidden" name="nome" value={conf.nome} />
      <input type="hidden" name="uso" value={conf.uso} />
      <input type="hidden" name="parti" value={JSON.stringify(conf.parti)} />

      <div className="flex items-end gap-2">
        <label className="flex-1 text-xs font-medium text-slate-600">
          Nome della configurazione
          <input value={conf.nome} onChange={(e) => setConf({ ...conf, nome: e.target.value })} className={`${classiInput} mt-0.5`} />
        </label>
        {onCambiaModello ? (
          <button type="button" onClick={onCambiaModello} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-semibold text-slate-600">
            Altro modello
          </button>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1 text-sm font-bold">
        {(["allenamento", "partita"] as Uso[]).map((x) => (
          <button
            key={x}
            type="button"
            onClick={() => setConf({ ...conf, uso: x, parti: conf.parti.map((p) => ({ ...p, formato: x === "partita" ? (p.formato ?? 7) : null })) })}
            className={`rounded-lg py-1.5 ${conf.uso === x ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            Per {x === "allenamento" ? "allenamenti" : "partite"}
          </button>
        ))}
      </div>

      <div className="mx-auto w-full max-w-[17rem]">
        <CampoMetri
          misure={m}
          svgRef={svg}
          className="w-full rounded-xl"
          onPointerDown={(e) => {
            const q = punto(e);
            if (!q) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const a = sel !== null ? conf.parti[sel]?.area : null;
            const tocca = (r: Rettangolo) => q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h;
            // si trascina la parte selezionata: si sposta; altrove si disegna
            // (un semplice tocco seleziona la parte toccata)
            if (a && tocca(a)) {
              gesto.current = { tipo: "sposta", da: q, area: a };
            } else {
              gesto.current = { tipo: "disegna", da: q, area: { ...q, w: 0, h: 0 } };
              setBozza({ ...q, w: 0, h: 0 });
            }
          }}
          onPointerMove={(e) => {
            const g = gesto.current;
            const q = punto(e);
            if (!g || !q) return;
            if (g.tipo === "disegna") {
              setBozza({ x: Math.min(g.da.x, q.x), y: Math.min(g.da.y, q.y), w: Math.abs(q.x - g.da.x), h: Math.abs(q.y - g.da.y) });
            } else if (sel !== null) {
              cambiaParte(sel, { area: arr(dentro({ ...g.area, x: g.area.x + q.x - g.da.x, y: g.area.y + q.y - g.da.y })) });
            }
          }}
          onPointerUp={(e) => {
            const g = gesto.current;
            const fine = punto(e);
            // tocco sulla parte selezionata senza spostarla: si deseleziona,
            // così si può disegnare anche sopra
            if (g?.tipo === "sposta" && fine && Math.hypot(fine.x - g.da.x, fine.y - g.da.y) < 0.5) setSel(null);
            gesto.current = null;
            if (g?.tipo === "disegna" && (!bozza || bozza.w < 2 || bozza.h < 2)) {
              const q = g.da;
              // tocco: seleziona la parte più piccola sotto il dito
              const sotto = conf.parti
                .map((p, i) => ({ i, a: p.area }))
                .filter(({ a }) => q.x >= a.x && q.x <= a.x + a.w && q.y >= a.y && q.y <= a.y + a.h)
                .sort((x, y) => x.a.w * x.a.h - y.a.w * y.a.h)[0];
              setSel(sotto ? sotto.i : null);
            } else if (g?.tipo === "disegna" && bozza) {
              const area = arr(bozza);
              if (conf.parti.length >= MAX_PARTI) {
                if (sel !== null) cambiaParte(sel, { area });
              } else {
                setConf({ ...conf, parti: [...conf.parti, nuovaParte(area)] });
                setSel(conf.parti.length);
              }
            }
            setBozza(null);
          }}
        >
          <PartiCampo parti={conf.parti} u={u} selezionata={sel} nomi />
          {bozza ? <rect x={bozza.x} y={bozza.y} width={bozza.w} height={bozza.h} fill="#fde047" fillOpacity={0.25} stroke="#fde047" strokeWidth={u * 0.3} /> : null}
        </CampoMetri>
        <p className="mt-1 text-center text-[11px] text-slate-500">
          Campo {misuraTesto(intero)} · trascina per disegnare una parte · tocca una parte per selezionarla, trascinala per spostarla
        </p>
      </div>

      <div className="space-y-2">
        {conf.parti.map((p, i) => (
          <div
            key={i}
            onClick={() => setSel(i)}
            className={`rounded-xl border bg-white p-2.5 ${sel === i ? "border-emerald-600 ring-2 ring-emerald-600/20" : "border-slate-200"}`}
          >
            <div className="flex items-center gap-2">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-white"
                style={{ boxShadow: `inset 0 0 0 2.5px ${COLORI_PARTI[i % COLORI_PARTI.length]}` }}
              >
                {i + 1}
              </span>
              <input value={p.nome} onChange={(e) => cambiaParte(i, { nome: e.target.value })} className={classiInput} />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConf({ ...conf, parti: conf.parti.filter((_, j) => j !== i) });
                  setSel(null);
                }}
                className="h-8 w-8 shrink-0 rounded-lg border border-red-200 text-sm font-bold text-red-700"
                aria-label="Togli"
              >
                ✕
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-9 text-xs text-slate-600">
              <span>↔</span>
              <input
                key={`w${p.area.w}`}
                defaultValue={p.area.w}
                inputMode="decimal"
                onBlur={(e) => scriviMisura(i, "w", e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), scriviMisura(i, "w", e.currentTarget.value))}
                className="w-14 rounded-md border border-slate-300 px-1.5 py-1 text-center text-sm text-slate-900"
                aria-label="Larghezza in metri"
              />
              <span>×</span>
              <span>↕</span>
              <input
                key={`h${p.area.h}`}
                defaultValue={p.area.h}
                inputMode="decimal"
                onBlur={(e) => scriviMisura(i, "h", e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), scriviMisura(i, "h", e.currentTarget.value))}
                className="w-14 rounded-md border border-slate-300 px-1.5 py-1 text-center text-sm text-slate-900"
                aria-label="Lunghezza in metri"
              />
              <span>m</span>
            </div>
            {conf.uso === "partita" ? (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-9">
                <select
                  value={p.formato ?? 7}
                  onChange={(e) => cambiaParte(i, { formato: Number(e.target.value) })}
                  className="rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-900"
                >
                  {[5, 7, 9, 11].map((n) => (
                    <option key={n} value={n}>
                      a {n}
                    </option>
                  ))}
                </select>
                {(["verticale", "orizzontale"] as Orientamento[]).map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => {
                      // ruotando, la parte scambia lati restando centrata
                      const a = p.area;
                      const giro = o !== p.orientamento ? { x: a.x + (a.w - a.h) / 2, y: a.y + (a.h - a.w) / 2, w: a.h, h: a.w } : a;
                      cambiaParte(i, { orientamento: o, area: arr(dentro(giro)) });
                    }}
                    className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${p.orientamento === o ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}
                  >
                    {o === "verticale" ? "↕ Verticale" : "↔ Orizzontale"}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => misureTipiche(i)}
                  className="rounded-full border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                >
                  Misure tipiche
                </button>
              </div>
            ) : null}
          </div>
        ))}
        {conf.parti.length === 0 ? <p className="text-center text-xs text-slate-500">Trascina sul campo per disegnare la prima parte.</p> : null}
      </div>
    </div>
  );
}
