"use client";

import { useRef, useState, type PointerEvent as EventoPuntatore, type ReactNode } from "react";
import { CampoMetri, DisegnoElemento, ZoneOccupate, unitaVista } from "@/components/campo-metri";
import {
  COLORI_ATTREZZO,
  COLORI_GIOCATORE,
  arrotonda,
  eDiSpazio,
  misuraTesto,
  porzioniPronte,
  type ColoreGiocatore,
  type Elemento,
  type Esercizio,
  type Rettangolo,
  type TipoAttrezzo,
} from "@/lib/seduta";

type Livello = "zona" | "materiali" | "movimenti";
type Strumento = "sposta" | "giocatore" | TipoAttrezzo | "passaggio" | "movimento" | "conduzione" | "tiro" | "zona";

const ATTREZZI: { id: TipoAttrezzo; nome: string }[] = [
  { id: "cono", nome: "Cono" },
  { id: "cinesino", nome: "Cinesino" },
  { id: "paletto", nome: "Paletto" },
  { id: "ostacolo", nome: "Ostacolo" },
  { id: "palla", nome: "Palla" },
  { id: "porticina", nome: "Porticina" },
  { id: "porta", nome: "Porta" },
];
const FRECCE = [
  { id: "passaggio", nome: "Passaggio" },
  { id: "movimento", nome: "Movimento" },
  { id: "conduzione", nome: "Conduzione" },
  { id: "tiro", nome: "Tiro" },
] as const;
const NOMI_COLORE: Record<ColoreGiocatore, string> = {
  rosso: "Rossi",
  blu: "Blu",
  giallo: "Jolly",
  verde: "Portiere",
  bianco: "Mister",
};

// Editor di un esercizio: prima la zona del campo (pronta o disegnata col
// dito), poi il disegno nella zona ingrandita, con giocatori, attrezzi e frecce.
export function EditorEsercizio({
  valore,
  onChange,
  porzione,
  occupate = [],
}: {
  valore: Esercizio;
  onChange: (e: Esercizio) => void;
  porzione: Rettangolo | null; // porzione di campo dell'allenamento
  occupate?: { area: Rettangolo; colore?: string; n?: number }[]; // zone occupate da altri in quel momento
}) {
  const [modo, setModo] = useState<Livello>(valore.area ? "materiali" : "zona");
  const [strumento, setStrumento] = useState<Strumento>("giocatore");
  const [colore, setColore] = useState<ColoreGiocatore>("rosso");
  const [selezionato, setSelezionato] = useState<number | null>(null);
  const [storia, setStoria] = useState<Elemento[][]>([]);
  const [bozza, setBozza] = useState<Rettangolo | null>(null);
  const [anteprima, setAnteprima] = useState<Elemento | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const gesto = useRef<{ tipo: "rett" | "freccia" | "sposta"; x: number; y: number; indice?: number; mosso?: boolean } | null>(null);

  const m = valore.campo;
  const intero = { x: 0, y: 0, w: m.larghezza, h: m.lunghezza };
  const area = valore.area ?? porzione ?? intero;
  const vista = modo === "zona" ? intero : area;
  const u = unitaVista(vista);

  function punto(e: EventoPuntatore) {
    const el = svg.current;
    if (!el) return null;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = el.getScreenCTM();
    if (!ctm) return null;
    const p = pt.matrixTransform(ctm.inverse());
    return {
      x: Math.round(Math.min(m.larghezza, Math.max(0, p.x)) * 10) / 10,
      y: Math.round(Math.min(m.lunghezza, Math.max(0, p.y)) * 10) / 10,
    };
  }

  function impostaElementi(elementi: Elemento[], salvaStoria = true) {
    if (salvaStoria) setStoria((s) => [...s.slice(-30), valore.elementi]);
    onChange({ ...valore, elementi });
  }
  function annulla() {
    const prima = storia.at(-1);
    if (!prima) return;
    setStoria((s) => s.slice(0, -1));
    setSelezionato(null);
    onChange({ ...valore, elementi: prima });
  }

  // Elemento più vicino al punto toccato (per spostarlo o selezionarlo)
  function vicino(p: { x: number; y: number }): number | null {
    let migliore: number | null = null;
    let distanza = u * 1.8;
    valore.elementi.forEach((e, i) => {
      // si toccano solo gli elementi del livello che si sta disegnando
      if (eDiSpazio(e) !== (modo === "materiali")) return;
      let d: number;
      if (e.t === "freccia") {
        const mx = (e.x1 + e.x2) / 2;
        const my = (e.y1 + e.y2) / 2;
        d = Math.min(Math.hypot(p.x - e.x2, p.y - e.y2), Math.hypot(p.x - mx, p.y - my), Math.hypot(p.x - e.x1, p.y - e.y1));
      } else if (e.t === "zona") {
        const dentro = p.x >= e.x && p.x <= e.x + e.w && p.y >= e.y && p.y <= e.y + e.h;
        d = dentro ? u * 1.5 : Infinity;
      } else d = Math.hypot(p.x - e.x, p.y - e.y);
      if (d < distanza) {
        distanza = d;
        migliore = i;
      }
    });
    return migliore;
  }

  function giu(e: EventoPuntatore<SVGSVGElement>) {
    const p = punto(e);
    if (!p) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (modo === "zona") {
      gesto.current = { tipo: "rett", x: p.x, y: p.y };
      setBozza({ x: p.x, y: p.y, w: 0, h: 0 });
      return;
    }
    if (strumento === "sposta") {
      const i = vicino(p);
      setSelezionato(i);
      if (i !== null) {
        setStoria((s) => [...s.slice(-30), valore.elementi]);
        gesto.current = { tipo: "sposta", x: p.x, y: p.y, indice: i };
      }
      return;
    }
    if (strumento === "zona" || FRECCE.some((f) => f.id === strumento)) {
      gesto.current = { tipo: strumento === "zona" ? "rett" : "freccia", x: p.x, y: p.y };
      return;
    }
    // Posa un giocatore o un attrezzo
    const nuovo: Elemento =
      strumento === "giocatore"
        ? { t: "giocatore", x: p.x, y: p.y, c: colore }
        : strumento === "porta" || strumento === "porticina"
          ? { t: strumento, x: p.x, y: p.y, r: p.y > area.y + area.h / 2 ? 180 : 0 }
          : { t: strumento as "cono", x: p.x, y: p.y, c: 0 };
    impostaElementi([...valore.elementi, nuovo]);
    setSelezionato(null);
  }

  function muovi(e: EventoPuntatore<SVGSVGElement>) {
    const g = gesto.current;
    const p = punto(e);
    if (!g || !p) return;
    const rett = { x: Math.min(g.x, p.x), y: Math.min(g.y, p.y), w: Math.abs(p.x - g.x), h: Math.abs(p.y - g.y) };
    if (g.tipo === "rett") {
      if (modo === "zona") setBozza(rett);
      else setAnteprima({ t: "zona", ...rett, c: 0 });
    } else if (g.tipo === "freccia") {
      setAnteprima({ t: "freccia", s: strumento as "passaggio", x1: g.x, y1: g.y, x2: p.x, y2: p.y });
    } else if (g.tipo === "sposta" && g.indice !== undefined) {
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      g.x = p.x;
      g.y = p.y;
      g.mosso = true;
      const el = valore.elementi.map((x, i) => {
        if (i !== g.indice) return x;
        if (x.t === "freccia") return { ...x, x1: x.x1 + dx, y1: x.y1 + dy, x2: x.x2 + dx, y2: x.y2 + dy };
        return { ...x, x: x.x + dx, y: x.y + dy };
      });
      onChange({ ...valore, elementi: el });
    }
  }

  function su() {
    const g = gesto.current;
    gesto.current = null;
    if (!g) return;
    if (modo === "zona" && bozza) {
      if (bozza.w >= 2 && bozza.h >= 2) onChange({ ...valore, area: arrotonda(bozza, m) });
      setBozza(null);
      return;
    }
    if (g.tipo === "sposta") {
      if (!g.mosso) setStoria((s) => s.slice(0, -1));
      return;
    }
    const a = anteprima;
    setAnteprima(null);
    if (!a) return;
    if (a.t === "zona" && (a.w < 1 || a.h < 1)) return;
    if (a.t === "freccia" && Math.hypot(a.x2 - a.x1, a.y2 - a.y1) < u * 1.2) return;
    impostaElementi([...valore.elementi, a.t === "zona" ? { ...a, ...arrotonda(a, m) } : a]);
  }

  const sel = selezionato !== null ? valore.elementi[selezionato] : null;
  function modificaSel(campi: Partial<Elemento>) {
    if (selezionato === null) return;
    impostaElementi(valore.elementi.map((e, i) => (i === selezionato ? ({ ...e, ...campi } as Elemento) : e)));
  }

  const pronte = porzioniPronte(m);

  return (
    <div className="space-y-2">
      {/* Passo: zona o disegno */}
      <div className="grid grid-cols-3 rounded-xl bg-slate-200/70 p-1 text-[11px] font-bold leading-tight">
        {(
          [
            ["zona", "1 · Spazio"],
            ["materiali", "2 · Materiali"],
            ["movimenti", "3 · Movimenti e palla"],
          ] as const
        ).map(([id, t]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setModo(id);
              setSelezionato(null);
              if (id !== "zona") setStrumento(id === "materiali" ? "cono" : "giocatore");
            }}
            className={`rounded-lg py-2 ${modo === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {modo === "zona" ? (
        <div className="flex flex-wrap gap-1.5">
          {porzione ? <Chip attivo={false} onClick={() => onChange({ ...valore, area: porzione })}>Porzione dell&apos;allenamento</Chip> : null}
          {pronte.map((p) => (
            <Chip
              key={p.id}
              attivo={Boolean(valore.area && misuraTesto(valore.area) === misuraTesto(p.r) && valore.area.x === arrotonda(p.r, m).x && valore.area.y === arrotonda(p.r, m).y)}
              onClick={() => onChange({ ...valore, area: arrotonda(p.r, m) })}
            >
              {p.nome}
            </Chip>
          ))}
        </div>
      ) : (
        <Strumenti livello={modo} strumento={strumento} setStrumento={(s) => { setStrumento(s); setSelezionato(null); }} colore={colore} setColore={setColore} />
      )}

      <div className="mx-auto w-full max-w-md">
        <CampoMetri
          mostraConfini
          misure={m}
          vista={vista}
          svgRef={svg}
          className="w-full rounded-2xl"
          onPointerDown={giu}
          onPointerMove={muovi}
          onPointerUp={su}
          onPointerCancel={() => {
            gesto.current = null;
            setBozza(null);
            setAnteprima(null);
          }}
          style={{ maxHeight: "70vh" }}
        >
          <ZoneOccupate zone={occupate} u={u} />
          {modo === "zona" ? (
            <>
              {porzione ? <Fuori r={porzione} m={m} opacita={0.35} /> : null}
              {valore.area && !bozza ? (
                <>
                  <Fuori r={valore.area} m={m} opacita={0.45} />
                  <rect x={valore.area.x} y={valore.area.y} width={valore.area.w} height={valore.area.h} fill="none" stroke="#fde047" strokeWidth={u * 0.25} />
                  <Etichetta x={valore.area.x + valore.area.w / 2} y={valore.area.y + valore.area.h / 2} u={u}>
                    {misuraTesto(valore.area)}
                  </Etichetta>
                </>
              ) : null}
              {bozza ? (
                <>
                  <rect x={bozza.x} y={bozza.y} width={bozza.w} height={bozza.h} fill="#fde047" fillOpacity={0.2} stroke="#fde047" strokeWidth={u * 0.25} />
                  <Etichetta x={bozza.x + bozza.w / 2} y={bozza.y + bozza.h / 2} u={u}>
                    {misuraTesto(arrotonda(bozza, m))}
                  </Etichetta>
                </>
              ) : null}
            </>
          ) : (
            <>
              {valore.area ? <rect x={area.x} y={area.y} width={area.w} height={area.h} fill="none" stroke="white" strokeWidth={u * 0.15} strokeDasharray={`${u * 0.8} ${u * 0.5}`} /> : null}
              {valore.elementi.map((e, i) => (
                <g key={i} opacity={eDiSpazio(e) === (modo === "materiali") ? 1 : 0.45}>
                  <DisegnoElemento e={e} u={u} selezionato={selezionato === i} />
                </g>
              ))}
              {anteprima ? <DisegnoElemento e={anteprima} u={u} /> : null}
            </>
          )}
        </CampoMetri>
      </div>

      {modo === "zona" ? (
        <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            {valore.area ? `Zona: ${misuraTesto(valore.area)}` : "Scegli una zona pronta o trascina sul campo per disegnarla."}
          </span>
          <button
            type="button"
            onClick={() => {
              setModo("materiali");
              setStrumento("cono");
              requestAnimationFrame(() => svg.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
            }}
            className="shrink-0 rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white"
          >
            Materiali →
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="min-w-0 flex-1 text-slate-500">
            {strumento === "sposta"
              ? "Tocca un elemento per selezionarlo, trascinalo per spostarlo"
              : FRECCE.some((f) => f.id === strumento) || strumento === "zona"
                ? "Trascina dal punto di partenza a quello di arrivo"
                : "Tocca il campo per posare"}
          </span>
          <button type="button" onClick={annulla} disabled={!storia.length} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold disabled:opacity-40">
            ↶ Annulla
          </button>
          <button
            type="button"
            onClick={() => {
              if (valore.elementi.length && confirm("Togliere tutti i disegni di questo esercizio?")) impostaElementi([]);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold"
          >
            Pulisci
          </button>
        </div>
      )}

      {/* Elemento selezionato */}
      {modo !== "zona" && sel ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2 text-xs">
          <span className="font-bold capitalize">{sel.t === "freccia" ? sel.s : sel.t}</span>
          {sel.t === "giocatore" ? (
            <>
              {(Object.keys(COLORI_GIOCATORE) as ColoreGiocatore[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => modificaSel({ c })}
                  className={`h-6 w-6 rounded-full border border-slate-400 ${sel.c === c ? "ring-2 ring-slate-900 ring-offset-1" : ""}`}
                  style={{ backgroundColor: COLORI_GIOCATORE[c] }}
                  aria-label={NOMI_COLORE[c]}
                />
              ))}
              <input
                value={sel.n ?? ""}
                onChange={(e) => modificaSel({ n: e.target.value.slice(0, 3) || undefined })}
                placeholder="N°"
                className="w-12 rounded-md border border-slate-300 px-1.5 py-1"
                aria-label="Numero o lettera"
              />
            </>
          ) : null}
          {"c" in sel && sel.t !== "giocatore"
            ? COLORI_ATTREZZO.map((c, k) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => modificaSel({ c: k } as Partial<Elemento>)}
                  className={`h-6 w-6 rounded-full border border-slate-400 ${sel.c === k ? "ring-2 ring-slate-900 ring-offset-1" : ""}`}
                  style={{ backgroundColor: c }}
                  aria-label={`Colore ${k + 1}`}
                />
              ))
            : null}
          {sel.t === "porta" || sel.t === "porticina" ? (
            <button type="button" onClick={() => modificaSel({ r: (sel.r + 90) % 360 })} className="rounded-md border border-slate-300 bg-white px-2 py-1 font-bold">
              ⟳ Ruota
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              impostaElementi(valore.elementi.filter((_, i) => i !== selezionato));
              setSelezionato(null);
            }}
            className="ml-auto rounded-md border border-red-300 bg-white px-2 py-1 font-bold text-red-700"
          >
            Togli
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Strumenti({
  livello,
  strumento,
  setStrumento,
  colore,
  setColore,
}: {
  livello: Livello;
  strumento: Strumento;
  setStrumento: (s: Strumento) => void;
  colore: ColoreGiocatore;
  setColore: (c: ColoreGiocatore) => void;
}) {
  const bottone = (id: Strumento, nome: string, icona: ReactNode) => (
    <button
      key={id}
      type="button"
      onClick={() => setStrumento(id)}
      className={`flex min-w-[3.6rem] flex-col items-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[10px] font-bold ${
        strumento === id ? "bg-emerald-700 text-white shadow" : "bg-white text-slate-700"
      }`}
    >
      <svg viewBox="-2 -2 4 4" className="h-6 w-6">
        <rect x={-2} y={-2} width={4} height={4} rx={0.7} fill="#047857" />
        {icona}
      </svg>
      {nome}
    </button>
  );
  const u = 1.6;
  return (
    <div className="space-y-1.5">
      <div className="-mx-4 overflow-x-auto px-4">
        <div className="flex w-max gap-1 rounded-2xl bg-slate-100 p-1">
          {bottone("sposta", "Seleziona", <path d="M-1.2,-1.6 L1.2,0.2 L0.1,0.3 L0.8,1.6 L0.3,1.8 L-0.3,0.6 L-1.2,1.3 Z" fill="white" />)}
          {livello === "movimenti"
            ? bottone("giocatore", "Giocatore", <circle r={1.2} fill={COLORI_GIOCATORE[colore]} stroke="#0f172a" strokeWidth={0.2} />)
            : null}
          {ATTREZZI.filter((a) => (a.id === "palla") === (livello === "movimenti")).map((a) =>
            bottone(a.id, a.nome, <DisegnoElemento e={iconaAttrezzo(a.id)} u={a.id === "porta" ? 0.55 : a.id === "porticina" ? 1.1 : u} />),
          )}
          {livello === "movimenti"
            ? FRECCE.map((f) =>
                bottone(
                  f.id,
                  f.nome,
                  <DisegnoElemento e={{ t: "freccia", s: f.id, x1: -1.5, y1: 1.3, x2: 1.5, y2: -1.3 }} u={1.1} />,
                ),
              )
            : bottone("zona", "Area", <rect x={-1.5} y={-1.2} width={3} height={2.4} fill="#f97316" fillOpacity={0.3} stroke="#f97316" strokeWidth={0.2} strokeDasharray="0.5 0.3" />)}
        </div>
      </div>
      {strumento === "giocatore" ? (
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(COLORI_GIOCATORE) as ColoreGiocatore[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColore(c)}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${colore === c ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white"}`}
            >
              <span className="h-3 w-3 rounded-full border border-slate-400" style={{ backgroundColor: COLORI_GIOCATORE[c] }} />
              {NOMI_COLORE[c]}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function iconaAttrezzo(t: TipoAttrezzo): Elemento {
  if (t === "porta" || t === "porticina") return { t, x: 0, y: 0.5, r: 0 };
  return { t, x: 0, y: 0, c: 0 };
}

// Oscura il campo fuori da un rettangolo
function Fuori({ r, m, opacita }: { r: Rettangolo; m: { lunghezza: number; larghezza: number }; opacita: number }) {
  const d = `M0,0 H${m.larghezza} V${m.lunghezza} H0 Z M${r.x},${r.y} V${r.y + r.h} H${r.x + r.w} V${r.y} Z`;
  return <path d={d} fill="#0f172a" fillOpacity={opacita} fillRule="evenodd" />;
}

function Etichetta({ x, y, u, children }: { x: number; y: number; u: number; children: ReactNode }) {
  return (
    <g>
      <rect x={x - u * 3.4} y={y - u * 0.9} width={u * 6.8} height={u * 1.8} rx={u * 0.5} fill="#0f172a" fillOpacity={0.75} />
      <text x={x} y={y + u * 0.45} textAnchor="middle" fontSize={u * 1.2} fontWeight={700} fill="white">
        {children}
      </text>
    </g>
  );
}

function Chip({ attivo, onClick, children }: { attivo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${attivo ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-300 bg-white text-slate-700"}`}
    >
      {children}
    </button>
  );
}

// Porzione di campo dell'allenamento: pronta o disegnata trascinando.
// Invia "porzione" come JSON (null = tutto il campo).
export function EditorPorzione({ misure: m, iniziale }: { misure: { lunghezza: number; larghezza: number }; iniziale: Rettangolo | null }) {
  const [porzione, setPorzione] = useState<Rettangolo | null>(iniziale);
  const [bozza, setBozza] = useState<Rettangolo | null>(null);
  const inizio = useRef<{ x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const u = unitaVista({ x: 0, y: 0, w: m.larghezza, h: m.lunghezza });

  function punto(e: EventoPuntatore) {
    const el = svg.current;
    const ctm = el?.getScreenCTM();
    if (!el || !ctm) return null;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(ctm.inverse());
    return { x: Math.min(m.larghezza, Math.max(0, p.x)), y: Math.min(m.lunghezza, Math.max(0, p.y)) };
  }

  return (
    <div className="space-y-2">
      <input type="hidden" name="porzione" value={JSON.stringify(porzione)} />
      <div className="flex flex-wrap gap-1.5">
        {porzioniPronte(m).map((p) => {
          const r = arrotonda(p.r, m);
          const attivo = p.id === "intero" ? !porzione : Boolean(porzione && porzione.x === r.x && porzione.y === r.y && porzione.w === r.w && porzione.h === r.h);
          return (
            <Chip key={p.id} attivo={attivo} onClick={() => setPorzione(p.id === "intero" ? null : r)}>
              {p.nome}
            </Chip>
          );
        })}
      </div>
      <CampoMetri
          mostraConfini
        misure={m}
        svgRef={svg}
        className="mx-auto w-full max-w-xs rounded-2xl"
        onPointerDown={(e) => {
          const p = punto(e);
          if (!p) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          inizio.current = p;
          setBozza({ ...p, w: 0, h: 0 });
        }}
        onPointerMove={(e) => {
          const a = inizio.current;
          const p = punto(e);
          if (!a || !p) return;
          setBozza({ x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) });
        }}
        onPointerUp={() => {
          inizio.current = null;
          if (bozza && bozza.w >= 3 && bozza.h >= 3) setPorzione(arrotonda(bozza, m));
          setBozza(null);
        }}
      >
        {porzione && !bozza ? (
          <>
            <Fuori r={porzione} m={m} opacita={0.5} />
            <rect x={porzione.x} y={porzione.y} width={porzione.w} height={porzione.h} fill="none" stroke="#fde047" strokeWidth={u * 0.25} />
            <Etichetta x={porzione.x + porzione.w / 2} y={porzione.y + porzione.h / 2} u={u}>
              {misuraTesto(porzione)}
            </Etichetta>
          </>
        ) : null}
        {bozza ? (
          <>
            <rect x={bozza.x} y={bozza.y} width={bozza.w} height={bozza.h} fill="#fde047" fillOpacity={0.2} stroke="#fde047" strokeWidth={u * 0.25} />
            <Etichetta x={bozza.x + bozza.w / 2} y={bozza.y + bozza.h / 2} u={u}>
              {misuraTesto(arrotonda(bozza, m))}
            </Etichetta>
          </>
        ) : null}
      </CampoMetri>
      <p className="text-center text-xs text-slate-500">
        Campo {misuraTesto({ x: 0, y: 0, w: m.larghezza, h: m.lunghezza })} · trascina per disegnare una porzione
      </p>
    </div>
  );
}
