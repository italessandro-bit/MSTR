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
import { agganciaSpostamento, piuVicino, prossimo, riferimentiCampo, type Asse, type Riferimenti } from "@/lib/riferimenti";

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
  const gesto = useRef<{ tipo: "disegna" | "sposta" | "lati"; da: { x: number; y: number }; area: Rettangolo; lati?: Lati } | null>(null);
  const [bozza, setBozza] = useState<Rettangolo | null>(null);
  const [guide, setGuide] = useState<{ x: number[]; y: number[] } | null>(null);
  const rif = riferimentiCampo(m, conf.parti, sel);
  const aggancio = u * 0.8; // metri entro cui una linea "calamita"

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
            const lati = a ? latiToccati(a, q, u * 1.3) : null;
            if (a && lati) {
              gesto.current = { tipo: "lati", da: q, area: a, lati };
            } else if (a && tocca(a)) {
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
            } else if (sel !== null && g.tipo === "sposta") {
              const mossa = dentro({ ...g.area, x: g.area.x + q.x - g.da.x, y: g.area.y + q.y - g.da.y });
              const ag = agganciaSpostamento(mossa, rif, aggancio);
              setGuide(ag.guide);
              cambiaParte(sel, { area: arr(dentro(ag.area)) });
            } else if (sel !== null && g.tipo === "lati" && g.lati) {
              // ogni lato si muove da solo e si aggancia alle linee vicine
              const a = g.area;
              let x1 = a.x, x2 = a.x + a.w, y1 = a.y, y2 = a.y + a.h;
              const gx: number[] = [];
              const gy: number[] = [];
              const aggancia = (v: number, asse: "x" | "y") => {
                const t = piuVicino(v, rif[asse], aggancio);
                if (t) (asse === "x" ? gx : gy).push(t.v);
                return t ? t.v : v;
              };
              if (g.lati.l) x1 = Math.min(aggancia(q.x, "x"), x2 - 1);
              if (g.lati.r) x2 = Math.max(aggancia(q.x, "x"), x1 + 1);
              if (g.lati.t) y1 = Math.min(aggancia(q.y, "y"), y2 - 1);
              if (g.lati.b) y2 = Math.max(aggancia(q.y, "y"), y1 + 1);
              setGuide({ x: gx, y: gy });
              cambiaParte(sel, { area: arr({ x: x1, y: y1, w: x2 - x1, h: y2 - y1 }) });
            }
          }}
          onPointerUp={(e) => {
            const g = gesto.current;
            const fine = punto(e);
            // tocco sulla parte selezionata senza spostarla: si deseleziona,
            // così si può disegnare anche sopra
            if (g?.tipo === "sposta" && fine && Math.hypot(fine.x - g.da.x, fine.y - g.da.y) < 0.5) setSel(null);
            gesto.current = null;
            setGuide(null);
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
          {sel !== null && conf.parti[sel] ? <Maniglie a={conf.parti[sel].area} u={u} /> : null}
          {guide ? <Guide guide={guide} m={m} u={u} /> : null}
          {bozza ? <rect x={bozza.x} y={bozza.y} width={bozza.w} height={bozza.h} fill="#fde047" fillOpacity={0.25} stroke="#fde047" strokeWidth={u * 0.3} /> : null}
        </CampoMetri>
        <p className="mt-1 text-center text-[11px] text-slate-500">
          Campo {misuraTesto(intero)} · trascina per disegnare una parte · tocca una parte per selezionarla, trascinala per spostarla o trascina un suo lato · i bordi si agganciano alle linee
        </p>
      </div>

      {sel !== null && conf.parti[sel] ? (
        <PannelloPosizione
          parte={conf.parti[sel]}
          indice={sel}
          rif={rif}
          onArea={(a) => cambiaParte(sel, { area: arr(dentro(a)) })}
          onGuide={setGuide}
        />
      ) : null}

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

type Lati = { l?: boolean; r?: boolean; t?: boolean; b?: boolean };

// Quali lati della parte sono sotto il dito (negli angoli, due)
function latiToccati(a: Rettangolo, q: { x: number; y: number }, tol: number): Lati | null {
  const dentroX = q.x > a.x - tol && q.x < a.x + a.w + tol;
  const dentroY = q.y > a.y - tol && q.y < a.y + a.h + tol;
  if (!dentroX || !dentroY) return null;
  // su parti piccole la tolleranza non deve coprire tutta la parte
  const tx = Math.min(tol, a.w / 4);
  const ty = Math.min(tol, a.h / 4);
  const lati: Lati = {
    l: Math.abs(q.x - a.x) <= tx,
    r: Math.abs(q.x - (a.x + a.w)) <= tx,
    t: Math.abs(q.y - a.y) <= ty,
    b: Math.abs(q.y - (a.y + a.h)) <= ty,
  };
  return lati.l || lati.r || lati.t || lati.b ? lati : null;
}

function Maniglie({ a, u }: { a: Rettangolo; u: number }) {
  const lungo = u * 2.2;
  const spesso = u * 0.7;
  const barre = [
    { x: a.x - spesso / 2, y: a.y + a.h / 2 - lungo / 2, w: spesso, h: lungo },
    { x: a.x + a.w - spesso / 2, y: a.y + a.h / 2 - lungo / 2, w: spesso, h: lungo },
    { x: a.x + a.w / 2 - lungo / 2, y: a.y - spesso / 2, w: lungo, h: spesso },
    { x: a.x + a.w / 2 - lungo / 2, y: a.y + a.h - spesso / 2, w: lungo, h: spesso },
  ];
  const angoli = [
    [a.x, a.y],
    [a.x + a.w, a.y],
    [a.x, a.y + a.h],
    [a.x + a.w, a.y + a.h],
  ];
  return (
    <g pointerEvents="none">
      {barre.map((b, i) => (
        <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx={spesso / 2} fill="white" stroke="#0f172a" strokeWidth={u * 0.15} />
      ))}
      {angoli.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={u * 0.55} fill="white" stroke="#0f172a" strokeWidth={u * 0.15} />
      ))}
    </g>
  );
}

// Linee di riferimento a cui la parte si è agganciata
function Guide({ guide, m, u }: { guide: { x: number[]; y: number[] }; m: Misure; u: number }) {
  return (
    <g pointerEvents="none">
      {guide.x.map((x, i) => (
        <line key={`x${i}`} x1={x} x2={x} y1={-u} y2={m.lunghezza + u} stroke="#e11d48" strokeWidth={u * 0.22} strokeDasharray={`${u * 0.8} ${u * 0.5}`} />
      ))}
      {guide.y.map((y, i) => (
        <line key={`y${i}`} y1={y} y2={y} x1={-u} x2={m.larghezza + u} stroke="#e11d48" strokeWidth={u * 0.22} strokeDasharray={`${u * 0.8} ${u * 0.5}`} />
      ))}
    </g>
  );
}

// Posizione della parte rispetto alle linee del campo: appoggiarla a una
// linea, allungare un solo lato fino a una linea, centrarla tra due linee
// o farle occupare lo spazio tra due linee
function PannelloPosizione({
  parte,
  indice,
  rif,
  onArea,
  onGuide,
}: {
  parte: Parte;
  indice: number;
  rif: Riferimenti;
  onArea: (a: Rettangolo) => void;
  onGuide: (g: { x: number[]; y: number[] } | null) => void;
}) {
  const a = parte.area;
  const [asse, setAsse] = useState<Asse>("x");
  const inizio = asse === "x" ? a.x : a.y;
  const fine = inizio + (asse === "x" ? a.w : a.h);
  const elenco = rif[asse];
  // proposte: le linee subito fuori dalla parte
  const propostaA = [...elenco].reverse().find((r) => r.v <= inizio + 0.05) ?? elenco[0];
  const propostaB = elenco.find((r) => r.v >= fine - 0.05) ?? elenco[elenco.length - 1];
  const [scelte, setScelte] = useState<{ chiave: string; a: number; b: number } | null>(null);
  const chiave = `${indice}${asse}`;
  const va = scelte?.chiave === chiave ? scelte.a : propostaA.v;
  const vb = scelte?.chiave === chiave ? scelte.b : propostaB.v;
  const basso = Math.min(va, vb);
  const alto = Math.max(va, vb);
  const mostra = (g: { x: number[]; y: number[] }) => {
    onGuide(g);
    window.setTimeout(() => onGuide(null), 1200);
  };
  const linee = (v1: number, v2?: number) => (asse === "x" ? { x: v2 === undefined ? [v1] : [v1, v2], y: [] } : { x: [], y: v2 === undefined ? [v1] : [v1, v2] });

  function appoggia(lato: "l" | "r" | "t" | "b", allunga: boolean) {
    const ax: Asse = lato === "l" || lato === "r" ? "x" : "y";
    const verso = lato === "l" || lato === "t" ? -1 : 1;
    const bordo = lato === "l" ? a.x : lato === "r" ? a.x + a.w : lato === "t" ? a.y : a.y + a.h;
    const t = prossimo(bordo, rif[ax], verso);
    if (!t) return;
    const d = t.v - bordo;
    let n = { ...a };
    if (!allunga) n = ax === "x" ? { ...a, x: a.x + d } : { ...a, y: a.y + d };
    else if (lato === "l") n = { ...a, x: t.v, w: a.w - d };
    else if (lato === "r") n = { ...a, w: a.w + d };
    else if (lato === "t") n = { ...a, y: t.v, h: a.h - d };
    else n = { ...a, h: a.h + d };
    onArea(n);
    mostra(ax === "x" ? { x: [t.v], y: [] } : { x: [], y: [t.v] });
  }
  function centra() {
    const dim = asse === "x" ? a.w : a.h;
    const pos = (basso + alto) / 2 - dim / 2;
    onArea(asse === "x" ? { ...a, x: pos } : { ...a, y: pos });
    mostra(linee(basso, alto));
  }
  function riempi() {
    if (alto - basso < 1) return;
    onArea(asse === "x" ? { ...a, x: basso, w: alto - basso } : { ...a, y: basso, h: alto - basso });
    mostra(linee(basso, alto));
  }
  const bottone = "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 active:bg-slate-100";
  const sceltaLinea = (valore: number, cambia: (v: number) => void) => (
    <select
      value={valore}
      onChange={(e) => {
        cambia(Number(e.target.value));
      }}
      onFocus={() => onGuide(linee(valore))}
      onBlur={() => onGuide(null)}
      className="w-full rounded-md border border-slate-300 bg-white px-1.5 py-1.5 text-xs text-slate-900"
    >
      {elenco.map((r) => (
        <option key={r.v} value={r.v}>
          {r.nome}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        Posizione di «{parte.nome}» rispetto alle linee
      </p>
      <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5">
        <span className="text-xs text-slate-600">Appoggia</span>
        <div className="grid grid-cols-4 gap-1">
          <button type="button" className={bottone} onClick={() => appoggia("l", false)} title="Sposta fino alla linea a sinistra">⇤</button>
          <button type="button" className={bottone} onClick={() => appoggia("r", false)} title="Sposta fino alla linea a destra">⇥</button>
          <button type="button" className={bottone} onClick={() => appoggia("t", false)} title="Sposta fino alla linea sopra">⤒</button>
          <button type="button" className={bottone} onClick={() => appoggia("b", false)} title="Sposta fino alla linea sotto">⤓</button>
        </div>
        <span className="text-xs text-slate-600">Allunga fino a</span>
        <div className="grid grid-cols-4 gap-1">
          <button type="button" className={bottone} onClick={() => appoggia("l", true)} title="Porta il lato sinistro alla linea successiva">◧ ←</button>
          <button type="button" className={bottone} onClick={() => appoggia("r", true)} title="Porta il lato destro alla linea successiva">→ ◨</button>
          <button type="button" className={bottone} onClick={() => appoggia("t", true)} title="Porta il lato alto alla linea successiva">⬒ ↑</button>
          <button type="button" className={bottone} onClick={() => appoggia("b", true)} title="Porta il lato basso alla linea successiva">↓ ⬓</button>
        </div>
      </div>
      <p className="text-[11px] text-slate-500">
        Ogni tocco porta la parte (o solo quel lato) alla linea successiva: linee laterali e di fondo, metà campo, aree, bordi delle altre parti.
      </p>

      <div className="rounded-lg border border-slate-200 bg-white p-2">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">Tra due linee</span>
          <div className="grid grid-cols-2 gap-0.5 rounded-lg bg-slate-200/70 p-0.5 text-[11px] font-bold">
            {(["x", "y"] as Asse[]).map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => setAsse(x)}
                className={`rounded-md px-2 py-1 ${asse === x ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
              >
                {x === "x" ? "↔ in larghezza" : "↕ in lunghezza"}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          {sceltaLinea(va, (v) => setScelte({ chiave, a: v, b: vb }))}
          {sceltaLinea(vb, (v) => setScelte({ chiave, a: va, b: v }))}
        </div>
        <p className="mt-1 text-[11px] text-slate-500">Spazio tra le due linee: {(Math.round((alto - basso) * 10) / 10).toString().replace(".", ",")} m</p>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button type="button" className={bottone} onClick={centra}>
            Centra tra le linee
          </button>
          <button type="button" className={bottone} onClick={riempi}>
            Occupa lo spazio tra le linee
          </button>
        </div>
      </div>
    </div>
  );
}
