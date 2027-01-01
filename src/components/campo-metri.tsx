import type { ReactNode } from "react";
import { lineeAutomatiche, segnatureDelCampo, type Aspetto, type TipoLinee } from "@/lib/disegno-campo";
import { COLORI_PARTI, type Parte } from "@/lib/configurazioni";
import { aspettoDi, COLORI_ATTREZZO, COLORI_GIOCATORE, lineeDi, stazioniDellaFase, type Elemento, type Esercizio, type Misure, type Rettangolo } from "@/lib/seduta";

// Colori di ogni aspetto del fondo: bordo attorno, campo, linee
const ASPETTO: Record<Aspetto, { fuori: string; campo: string; linee: string; opacita: number }> = {
  erba_naturale: { fuori: "#065f46", campo: "#15803d", linee: "#ffffff", opacita: 0.8 },
  erba_sintetica: { fuori: "#14532d", campo: "#22a352", linee: "#ffffff", opacita: 0.95 },
  terra: { fuori: "#57391f", campo: "#a87443", linee: "#ffffff", opacita: 0.7 },
  sabbia: { fuori: "#b08d57", campo: "#e6cf98", linee: "#1d4ed8", opacita: 0.9 },
  palestra: { fuori: "#475569", campo: "#d4a062", linee: "#1e3a8a", opacita: 0.9 },
  neutro: { fuori: "#374151", campo: "#4b6b55", linee: "#ffffff", opacita: 0.75 },
};

// Campo in metri, in SVG: segnature in scala secondo il tipo di linee
// (misure fisse da regolamento, non stirate sul campo) e fondo disegnato
// secondo l'aspetto. "vista" è la parte di campo mostrata.
// mostraConfini: scrive attorno al campo cosa confina con ogni lato.
export function CampoMetri({
  misure,
  vista,
  children,
  className = "",
  svgRef,
  mostraConfini = false,
  ...eventi
}: {
  misure: Misure;
  vista?: Rettangolo | null;
  children?: ReactNode;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
  mostraConfini?: boolean;
} & Omit<React.SVGProps<SVGSVGElement>, "ref" | "children" | "className">) {
  const { lunghezza: L, larghezza: W } = misure;
  const v = vista ?? { x: 0, y: 0, w: W, h: L };
  const intero = v.x <= 0 && v.y <= 0 && v.w >= W && v.h >= L;
  const confini = mostraConfini && intero ? misure.confini : null;
  const lato = Math.max(v.w, v.h);
  const bordo = lato * (confini ? 0.085 : 0.04);
  const vb = `${v.x - bordo} ${v.y - bordo} ${v.w + bordo * 2} ${v.h + bordo * 2}`;
  const aspetto = aspettoDi(misure);
  // Indoor in resina colorata: campo del colore scelto, linee bianche, niente listoni
  const resina = aspetto === "palestra" && misure.colore ? misure.colore : null;
  const stile = resina ? { fuori: "#334155", campo: resina, linee: "#ffffff", opacita: 0.9 } : ASPETTO[aspetto];
  const linea = Math.max(0.08, lato / 350);
  return (
    <svg ref={svgRef} viewBox={vb} className={`block touch-none select-none ${className}`} {...eventi}>
      <rect x={v.x - bordo} y={v.y - bordo} width={v.w + bordo * 2} height={v.h + bordo * 2} fill={stile.fuori} />
      <rect x={-linea * 6} y={-linea * 6} width={W + linea * 12} height={L + linea * 12} fill={stile.campo} />
      {resina ? null : <Superficie aspetto={aspetto} W={W} L={L} lato={lato} />}
      <Segnature tipo={lineeDi(misure)} W={W} L={L} linea={linea} colore={stile.linee} opacita={stile.opacita} />
      {confini ? <TestiConfini confini={confini} W={W} L={L} bordo={bordo} /> : null}
      {children}
    </svg>
  );
}

// Trama del fondo
function Superficie({ aspetto, W, L, lato }: { aspetto: Aspetto; W: number; L: number; lato: number }) {
  const grana = lato / 90;
  if (aspetto === "erba_naturale") {
    // strisce del taglio, larghe circa 5 m
    const n = Math.max(4, Math.round(L / 5.25));
    return (
      <g>
        {Array.from({ length: n }, (_, i) =>
          i % 2 ? <rect key={i} x={0} y={(L / n) * i} width={W} height={L / n} fill="white" fillOpacity={0.06} /> : null,
        )}
      </g>
    );
  }
  if (aspetto === "erba_sintetica") {
    // granulato: puntini regolari
    return (
      <g stroke="#052e16" strokeOpacity={0.22} strokeWidth={grana * 0.35} strokeLinecap="round" strokeDasharray={`0 ${grana}`}>
        {Array.from({ length: Math.ceil(L / grana) }, (_, i) => (
          <line key={i} x1={(i % 2) * grana * 0.5} y1={i * grana + grana / 2} x2={W} y2={i * grana + grana / 2} />
        ))}
      </g>
    );
  }
  if (aspetto === "terra" || aspetto === "sabbia") {
    // grana irregolare chiara e scura
    const scuro = aspetto === "terra" ? "#3f2a16" : "#8a6a35";
    const chiaro = aspetto === "terra" ? "#f5deb3" : "#fffbeb";
    return (
      <g strokeLinecap="round">
        {Array.from({ length: Math.ceil(L / (grana * 1.3)) }, (_, i) => (
          <line
            key={i}
            x1={((i * 7) % 5) * grana * 0.3}
            y1={i * grana * 1.3}
            x2={W}
            y2={i * grana * 1.3}
            stroke={i % 3 ? scuro : chiaro}
            strokeOpacity={i % 3 ? 0.22 : 0.35}
            strokeWidth={grana * (0.2 + (i % 4) * 0.08)}
            strokeDasharray={`0 ${grana * (1.1 + (i % 5) * 0.35)}`}
          />
        ))}
      </g>
    );
  }
  if (aspetto === "palestra") {
    // listoni del parquet con le giunte sfalsate
    const listone = Math.max(W / 30, 0.8);
    const n = Math.ceil(W / listone);
    const giunte = 4;
    return (
      <g stroke="#7c4a1e" strokeOpacity={0.2} strokeWidth={listone * 0.06}>
        {Array.from({ length: n }, (_, i) => (
          <line key={i} x1={i * listone} y1={0} x2={i * listone} y2={L} />
        ))}
        {Array.from({ length: n * giunte }, (_, k) => {
          const i = k % n;
          const y = ((Math.floor(k / n) + ((i * 7) % giunte) / giunte) * L) / giunte;
          return <line key={`g${k}`} x1={i * listone} x2={(i + 1) * listone} y1={y} y2={y} />;
        })}
      </g>
    );
  }
  return null;
}

// Linee del campo secondo il tipo: misure fisse (da regolamento o tipiche),
// centrate sulle porte, non stirate sulle dimensioni del campo
export function Segnature({ tipo, W, L, linea, colore, opacita }: { tipo: TipoLinee; W: number; L: number; linea: number; colore: string; opacita: number }) {
  const s = segnatureDelCampo(tipo, W, L);
  const tratto = { stroke: colore, strokeOpacity: opacita, strokeWidth: linea, fill: "none" } as const;
  const punto = (cx: number, cy: number) => <circle cx={cx} cy={cy} r={linea * 1.6} fill={colore} fillOpacity={opacita} />;
  const c = W / 2;
  return (
    <g pointerEvents="none">
      <rect x={0} y={0} width={W} height={L} {...tratto} />
      {s.metaCampo ? <line x1={0} y1={L / 2} x2={W} y2={L / 2} {...tratto} /> : null}
      {s.cerchio ? (
        <>
          <circle cx={c} cy={L / 2} r={s.cerchio} {...tratto} />
          {punto(c, L / 2)}
        </>
      ) : null}
      {[0, 1].map((basso) => {
        // si disegna la metà in alto; quella in basso è specchiata
        const specchio = basso ? `translate(0 ${L}) scale(1 -1)` : undefined;
        const lunetta =
          s.lunetta && s.grande && s.dischetto && s.cerchio && s.dischetto + s.cerchio > s.grande.h
            ? Math.sqrt(s.cerchio ** 2 - (s.grande.h - s.dischetto) ** 2)
            : null;
        return (
          <g key={basso} transform={specchio}>
            {s.grande ? <rect x={c - s.grande.w / 2} y={0} width={s.grande.w} height={s.grande.h} {...tratto} /> : null}
            {s.piccola ? <rect x={c - s.piccola.w / 2} y={0} width={s.piccola.w} height={s.piccola.h} {...tratto} /> : null}
            {s.curva ? (
              <path
                d={`M${c - s.porta / 2 - s.curva},0 A${s.curva},${s.curva} 0 0 0 ${c - s.porta / 2},${s.curva} H${c + s.porta / 2} A${s.curva},${s.curva} 0 0 0 ${c + s.porta / 2 + s.curva},0`}
                {...tratto}
              />
            ) : null}
            {lunetta && s.grande && s.dischetto && s.cerchio ? (
              <path d={`M${c - lunetta},${s.grande.h} A${s.cerchio},${s.cerchio} 0 0 0 ${c + lunetta},${s.grande.h}`} {...tratto} />
            ) : null}
            {s.dischetto ? punto(c, s.dischetto) : null}
            {s.secondoDischetto ? punto(c, s.secondoDischetto) : null}
            <rect x={c - s.porta / 2} y={-Math.max(1, s.porta * 0.16)} width={s.porta} height={Math.max(1, s.porta * 0.16)} {...tratto} />
          </g>
        );
      })}
    </g>
  );
}

// Cosa confina con ogni lato, scritto nel bordo attorno al campo
function TestiConfini({ confini, W, L, bordo }: { confini: NonNullable<Misure["confini"]>; W: number; L: number; bordo: number }) {
  const f = bordo * 0.42;
  const t = { fontSize: f, fontWeight: 700, fill: "white", fillOpacity: 0.9, textAnchor: "middle" as const, dominantBaseline: "central" as const, pointerEvents: "none" as const };
  const corto = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);
  const maxOriz = Math.floor(W / (f * 0.58));
  const maxVert = Math.floor(L / (f * 0.58));
  const m = bordo * 0.55;
  return (
    <g>
      {confini.alto ? <text x={W / 2} y={-m} {...t}>{corto(confini.alto, maxOriz)}</text> : null}
      {confini.basso ? <text x={W / 2} y={L + m} {...t}>{corto(confini.basso, maxOriz)}</text> : null}
      {confini.sinistra ? (
        <text x={-m} y={L / 2} transform={`rotate(-90 ${-m} ${L / 2})`} {...t}>
          {corto(confini.sinistra, maxVert)}
        </text>
      ) : null}
      {confini.destra ? (
        <text x={W + m} y={L / 2} transform={`rotate(90 ${W + m} ${L / 2})`} {...t}>
          {corto(confini.destra, maxVert)}
        </text>
      ) : null}
    </g>
  );
}

// Dimensione dei simboli rispetto a ciò che si vede
export function unitaVista(v: Rettangolo) {
  return Math.max(v.w, v.h) / 38;
}

// Scurisce un colore esadecimale (per bordi e ombre degli attrezzi)
function scuro(hex: string, f = 0.35) {
  const n = parseInt(hex.slice(1), 16);
  const c = (k: number) => Math.round(((n >> k) & 255) * (1 - f));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

function Ombra({ x, y, rx, ry }: { x: number; y: number; rx: number; ry: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#000" fillOpacity={0.25} />;
}

// Alone di selezione attorno a un elemento
function Alone({ x, y, r }: { x: number; y: number; r: number }) {
  return <circle cx={x} cy={y} r={r} fill="#fde047" fillOpacity={0.22} stroke="#fde047" strokeWidth={r * 0.12} strokeDasharray={`${r * 0.35} ${r * 0.2}`} />;
}

// Un elemento disegnato (attrezzo, giocatore, freccia, zona)
export function DisegnoElemento({ e, u, selezionato = false }: { e: Elemento; u: number; selezionato?: boolean }) {
  switch (e.t) {
    case "giocatore": {
      const col = COLORI_GIOCATORE[e.c];
      const chiaro = e.c === "bianco" || e.c === "giallo";
      const r = u * 0.95;
      return (
        <g>
          {selezionato ? <Alone x={e.x} y={e.y} r={r * 1.55} /> : null}
          <Ombra x={e.x + r * 0.12} y={e.y + r * 0.22} rx={r} ry={r * 0.92} />
          <circle cx={e.x} cy={e.y} r={r} fill={col} stroke={chiaro ? "#475569" : scuro(col, 0.45)} strokeWidth={r * 0.16} />
          <ellipse cx={e.x - r * 0.3} cy={e.y - r * 0.38} rx={r * 0.38} ry={r * 0.22} fill="white" fillOpacity={0.35} />
          {e.n ? (
            <text x={e.x} y={e.y + r * 0.38} textAnchor="middle" fontSize={r * 1.1} fontWeight={800} fill={chiaro ? "#0f172a" : "white"}>
              {e.n}
            </text>
          ) : null}
        </g>
      );
    }
    case "cono": {
      const c = COLORI_ATTREZZO[e.c ?? 0];
      const h = u * 1.5;
      const b = u * 0.62;
      const top = e.y - h * 0.62;
      const base = e.y + h * 0.3;
      const banda = (t: number) => [e.x - b * t, top + (base - top) * t, e.x + b * t, top + (base - top) * t] as const;
      const [a1x, a1y, a2x, a2y] = banda(0.42);
      const [b1x, b1y, b2x, b2y] = banda(0.62);
      return (
        <g>
          {selezionato ? <Alone x={e.x} y={e.y} r={u * 1.35} /> : null}
          <Ombra x={e.x + u * 0.15} y={base + u * 0.12} rx={b * 1.35} ry={u * 0.26} />
          <rect x={e.x - b * 1.3} y={base - u * 0.1} width={b * 2.6} height={u * 0.28} rx={u * 0.1} fill={scuro(c, 0.2)} />
          <path d={`M${e.x - u * 0.09},${top} L${e.x + u * 0.09},${top} L${e.x + b},${base} L${e.x - b},${base} Z`} fill={c} stroke={scuro(c)} strokeWidth={u * 0.07} strokeLinejoin="round" />
          <path d={`M${a1x},${a1y} L${a2x},${a2y} L${b2x},${b2y} L${b1x},${b1y} Z`} fill="white" fillOpacity={0.9} />
          <path d={`M${e.x - u * 0.05},${top + u * 0.1} L${e.x - b * 0.55},${base - u * 0.05}`} stroke="white" strokeOpacity={0.35} strokeWidth={u * 0.1} strokeLinecap="round" />
        </g>
      );
    }
    case "cinesino": {
      const c = COLORI_ATTREZZO[e.c ?? 0];
      const r = u * 0.62;
      return (
        <g>
          {selezionato ? <Alone x={e.x} y={e.y} r={r * 1.9} /> : null}
          <Ombra x={e.x + r * 0.15} y={e.y + r * 0.22} rx={r} ry={r * 0.9} />
          <circle cx={e.x} cy={e.y} r={r} fill={c} stroke={scuro(c)} strokeWidth={u * 0.07} />
          <circle cx={e.x} cy={e.y} r={r * 0.66} fill="none" stroke={scuro(c, 0.18)} strokeWidth={u * 0.05} />
          <circle cx={e.x} cy={e.y} r={r * 0.3} fill={scuro(c, 0.5)} />
          <path d={`M${e.x - r * 0.75},${e.y - r * 0.3} A${r * 0.8},${r * 0.8} 0 0 1 ${e.x - r * 0.1},${e.y - r * 0.8}`} stroke="white" strokeOpacity={0.5} strokeWidth={u * 0.08} fill="none" strokeLinecap="round" />
        </g>
      );
    }
    case "paletto": {
      const c = COLORI_ATTREZZO[e.c ?? 0];
      const h = u * 1.9;
      const w = u * 0.24;
      const top = e.y - h * 0.85;
      const pezzi = 4;
      return (
        <g>
          {selezionato ? <Alone x={e.x} y={e.y - h * 0.35} r={u * 1.35} /> : null}
          <Ombra x={e.x + u * 0.3} y={e.y + u * 0.15} rx={u * 0.55} ry={u * 0.2} />
          <ellipse cx={e.x} cy={e.y + u * 0.08} rx={u * 0.45} ry={u * 0.2} fill="#1e293b" />
          {Array.from({ length: pezzi }, (_, k) => (
            <rect key={k} x={e.x - w / 2} y={top + ((e.y - top) / pezzi) * k} width={w} height={(e.y - top) / pezzi} fill={k % 2 ? "white" : c} />
          ))}
          <rect x={e.x - w / 2} y={top} width={w} height={e.y - top} fill="none" stroke={scuro(c, 0.5)} strokeWidth={u * 0.05} />
          <circle cx={e.x} cy={top} r={w * 0.62} fill={c} stroke={scuro(c, 0.5)} strokeWidth={u * 0.05} />
        </g>
      );
    }
    case "ostacolo": {
      const c = COLORI_ATTREZZO[e.c ?? 0];
      const l = u * 1.0;
      return (
        <g transform={`rotate(${e.r ?? 0} ${e.x} ${e.y})`}>
          {selezionato ? <Alone x={e.x} y={e.y} r={u * 1.4} /> : null}
          <Ombra x={e.x + u * 0.1} y={e.y + u * 0.3} rx={l * 1.1} ry={u * 0.22} />
          <rect x={e.x - l - u * 0.12} y={e.y - u * 0.45} width={u * 0.24} height={u * 0.9} rx={u * 0.08} fill={scuro(c, 0.3)} />
          <rect x={e.x + l - u * 0.12} y={e.y - u * 0.45} width={u * 0.24} height={u * 0.9} rx={u * 0.08} fill={scuro(c, 0.3)} />
          <rect x={e.x - l} y={e.y - u * 0.16} width={l * 2} height={u * 0.32} rx={u * 0.1} fill={c} stroke={scuro(c)} strokeWidth={u * 0.05} />
          {[-0.5, 0, 0.5].map((f) => (
            <rect key={f} x={e.x + l * f - u * 0.12} y={e.y - u * 0.16} width={u * 0.24} height={u * 0.32} fill="white" fillOpacity={0.85} />
          ))}
        </g>
      );
    }
    case "palla": {
      const r = u * 0.5;
      const pent = (k: number, rr: number) => [e.x + rr * Math.sin((k * 2 * Math.PI) / 5), e.y - rr * Math.cos((k * 2 * Math.PI) / 5)] as const;
      return (
        <g>
          {selezionato ? <Alone x={e.x} y={e.y} r={r * 2.4} /> : null}
          <Ombra x={e.x + r * 0.2} y={e.y + r * 0.3} rx={r} ry={r * 0.85} />
          <circle cx={e.x} cy={e.y} r={r} fill="white" stroke="#0f172a" strokeWidth={r * 0.12} />
          <polygon points={[0, 1, 2, 3, 4].map((k) => pent(k, r * 0.38).join(",")).join(" ")} fill="#0f172a" />
          {[0, 1, 2, 3, 4].map((k) => {
            const [x1, y1] = pent(k, r * 0.38);
            const [x2, y2] = pent(k, r * 0.92);
            return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0f172a" strokeWidth={r * 0.1} />;
          })}
        </g>
      );
    }
    case "porta":
    case "porticina": {
      const grande = e.t === "porta";
      const larga = grande ? Math.max(u * 3.2, 7.32) : Math.max(u * 2, 2);
      const fondo = larga * (grande ? 0.27 : 0.35);
      const x0 = e.x - larga / 2;
      const maglie = grande ? 8 : 5;
      const palo = u * (grande ? 0.32 : 0.24);
      return (
        <g transform={`rotate(${e.r} ${e.x} ${e.y})`}>
          {selezionato ? (
            <rect x={x0 - u * 0.5} y={e.y - fondo - u * 0.5} width={larga + u} height={fondo + u} rx={u * 0.4} fill="#fde047" fillOpacity={0.22} stroke="#fde047" strokeWidth={u * 0.15} />
          ) : null}
          <rect x={x0} y={e.y - fondo} width={larga} height={fondo} fill="white" fillOpacity={0.18} />
          {Array.from({ length: maglie - 1 }, (_, k) => (
            <line key={`v${k}`} x1={x0 + (larga / maglie) * (k + 1)} y1={e.y - fondo} x2={x0 + (larga / maglie) * (k + 1)} y2={e.y} stroke="white" strokeOpacity={0.5} strokeWidth={u * 0.05} />
          ))}
          {[1, 2].map((k) => (
            <line key={`o${k}`} x1={x0} y1={e.y - (fondo / 3) * k} x2={x0 + larga} y2={e.y - (fondo / 3) * k} stroke="white" strokeOpacity={0.5} strokeWidth={u * 0.05} />
          ))}
          <path d={`M${x0},${e.y} V${e.y - fondo} H${x0 + larga} V${e.y}`} fill="none" stroke="white" strokeOpacity={0.8} strokeWidth={u * 0.1} />
          <line x1={x0} y1={e.y} x2={x0 + larga} y2={e.y} stroke="#0f172a" strokeOpacity={0.45} strokeWidth={palo * 1.5} strokeLinecap="round" />
          <line x1={x0} y1={e.y} x2={x0 + larga} y2={e.y} stroke={grande ? "white" : "#fb923c"} strokeWidth={palo} strokeLinecap="round" />
        </g>
      );
    }
    case "zona": {
      const c = COLORI_ATTREZZO[e.c ?? 0];
      return (
        <rect
          x={e.x}
          y={e.y}
          width={e.w}
          height={e.h}
          fill={c}
          fillOpacity={selezionato ? 0.3 : 0.18}
          stroke={selezionato ? "#fde047" : c}
          strokeWidth={u * (selezionato ? 0.28 : 0.18)}
          strokeDasharray={`${u * 0.6} ${u * 0.4}`}
        />
      );
    }
    case "freccia":
      return <Freccia e={e} u={u} selezionato={selezionato} />;
  }
}

function Freccia({ e, u, selezionato }: { e: Extract<Elemento, { t: "freccia" }>; u: number; selezionato: boolean }) {
  const dx = e.x2 - e.x1;
  const dy = e.y2 - e.y1;
  const l = Math.hypot(dx, dy) || 1;
  const ux = dx / l;
  const uy = dy / l;
  const t = u * 0.9;
  const fx = e.x2 - ux * t * 0.8;
  const fy = e.y2 - uy * t * 0.8;
  let d = `M${e.x1},${e.y1} L${fx},${fy}`;
  if (e.s === "conduzione") {
    const passi = Math.max(2, Math.floor((l - t) / (u * 0.7)));
    const pezzi = [`M${e.x1},${e.y1}`];
    for (let k = 1; k <= passi; k++) {
      const f = k / passi;
      const o = k === passi ? 0 : k % 2 ? u * 0.35 : -u * 0.35;
      pezzi.push(`L${e.x1 + (fx - e.x1) * f - uy * o},${e.y1 + (fy - e.y1) * f + ux * o}`);
    }
    d = pezzi.join(" ");
  }
  const colore = e.s === "tiro" ? "#fde047" : "white";
  const spessore = e.s === "tiro" ? u * 0.3 : u * 0.18;
  return (
    <g>
      {selezionato ? <path d={d} stroke="#fde047" strokeOpacity={0.6} strokeWidth={spessore * 3} fill="none" strokeLinecap="round" /> : null}
      {e.s === "tiro" ? (
        <path d={d} stroke={colore} strokeWidth={spessore} fill="none" strokeLinecap="round" transform={`translate(${-uy * u * 0.25} ${ux * u * 0.25})`} />
      ) : null}
      <path
        d={d}
        stroke={colore}
        strokeWidth={spessore}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={e.s === "movimento" ? `${u * 0.55} ${u * 0.4}` : undefined}
      />
      <polygon
        points={`${e.x2},${e.y2} ${e.x2 - ux * t - uy * t * 0.55},${e.y2 - uy * t + ux * t * 0.55} ${e.x2 - ux * t + uy * t * 0.55},${e.y2 - uy * t - ux * t * 0.55}`}
        fill={colore}
      />
    </g>
  );
}

// Esercizio in sola lettura: la sua zona ingrandita con i disegni
export function AnteprimaEsercizio({
  misure,
  area,
  elementi,
  className = "",
}: {
  misure: Misure;
  area: Rettangolo | null;
  elementi: Elemento[];
  className?: string;
}) {
  const v = area ?? { x: 0, y: 0, w: misure.larghezza, h: misure.lunghezza };
  const u = unitaVista(v);
  return (
    <CampoMetri misure={misure} vista={v} className={className}>
      {area ? (
        <rect x={area.x} y={area.y} width={area.w} height={area.h} fill="none" stroke="white" strokeWidth={u * 0.2} strokeDasharray={`${u * 0.8} ${u * 0.5}`} />
      ) : null}
      {elementi.map((e, i) => (
        <DisegnoElemento key={i} e={e} u={u} />
      ))}
    </CampoMetri>
  );
}

// Zone occupate dai preparatori: tratteggio del loro colore
export type ZonaColorata = { area: Rettangolo; colore?: string; n?: number };
export function ZoneOccupate({ zone, u }: { zone: ZonaColorata[]; u: number }) {
  return (
    <g pointerEvents="none">
      {zone.map((z, i) => {
        const c = z.colore ?? "#f97316";
        return (
          <g key={i}>
            <rect x={z.area.x} y={z.area.y} width={z.area.w} height={z.area.h} fill={c} fillOpacity={0.22} stroke={c} strokeWidth={u * 0.22} />
            {Array.from({ length: Math.ceil((z.area.w + z.area.h) / (u * 1.4)) }, (_, k) => {
              const d = k * u * 1.4;
              return (
                <line
                  key={k}
                  x1={z.area.x + Math.min(d, z.area.w)}
                  y1={z.area.y + Math.max(0, d - z.area.w)}
                  x2={z.area.x + Math.max(0, d - z.area.h)}
                  y2={z.area.y + Math.min(d, z.area.h)}
                  stroke={c}
                  strokeOpacity={0.55}
                  strokeWidth={u * 0.15}
                />
              );
            })}
            {z.n ? (
              <>
                <circle cx={z.area.x + z.area.w / 2} cy={z.area.y + z.area.h / 2} r={u * 1.1} fill="#0f172a" stroke={c} strokeWidth={u * 0.2} />
                <text x={z.area.x + z.area.w / 2} y={z.area.y + z.area.h / 2 + u * 0.45} textAnchor="middle" fontSize={u * 1.3} fontWeight={800} fill="white">
                  {z.n}
                </text>
              </>
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

// Campo intero con la nostra parte evidenziata e le zone occupate da altri
export function MappaOccupazioni({
  misure,
  porzione,
  zone,
  className = "",
}: {
  misure: Misure;
  porzione: Rettangolo | null;
  zone: ZonaColorata[];
  className?: string;
}) {
  const u = unitaVista({ x: 0, y: 0, w: misure.larghezza, h: misure.lunghezza });
  return (
    <CampoMetri misure={misure} className={className}>
      {porzione ? <NostraParte porzione={porzione} misure={misure} u={u} /> : null}
      <ZoneOccupate zone={zone} u={u} />
    </CampoMetri>
  );
}

// Scurisce il campo fuori dalla nostra parte e la contorna in giallo
export function NostraParte({ porzione: r, misure: m, u }: { porzione: Rettangolo; misure: Misure; u: number }) {
  const d = `M0,0 H${m.larghezza} V${m.lunghezza} H0 Z M${r.x},${r.y} V${r.y + r.h} H${r.x + r.w} V${r.y} Z`;
  return (
    <g pointerEvents="none">
      <path d={d} fill="#0f172a" fillOpacity={0.4} fillRule="evenodd" />
      <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="none" stroke="#fde047" strokeWidth={u * 0.3} />
    </g>
  );
}

// Parti di una configurazione del campo: area colorata, numero e, per le
// partite, le linee del campo ridotto (ruotate se è in orizzontale)
export function PartiCampo({
  parti,
  u,
  selezionata = null,
  evidenzia = null,
  nomi = false,
}: {
  parti: Parte[];
  u: number;
  selezionata?: number | null;
  evidenzia?: number | null; // le altre parti restano sbiadite
  nomi?: boolean;
}) {
  return (
    <g pointerEvents="none">
      {parti.map((p, i) => {
        const c = COLORI_PARTI[i % COLORI_PARTI.length];
        const spenta = evidenzia !== null && evidenzia !== i;
        const { x, y, w, h } = p.area;
        const oriz = p.orientamento === "orizzontale";
        return (
          <g key={i} opacity={spenta ? 0.35 : 1}>
            <rect x={x} y={y} width={w} height={h} fill={c} fillOpacity={evidenzia === i ? 0.3 : 0.16} stroke={c} strokeWidth={u * (selezionata === i ? 0.35 : 0.2)} />
            {p.formato ? (
              <g transform={oriz ? `translate(${x + w} ${y}) rotate(90)` : `translate(${x} ${y})`}>
                <Segnature
                  tipo={lineeAutomatiche(p.formato)}
                  W={oriz ? h : w}
                  L={oriz ? w : h}
                  linea={u * 0.12}
                  colore={c}
                  opacita={0.95}
                />
              </g>
            ) : null}
            {selezionata === i ? (
              <rect x={x} y={y} width={w} height={h} fill="none" stroke="white" strokeWidth={u * 0.25} strokeDasharray={`${u} ${u * 0.6}`} />
            ) : null}
            <g transform={`translate(${x + w / 2} ${y + h / 2})`}>
              <circle r={u * 1.15} fill="#0f172a" stroke={c} strokeWidth={u * 0.22} />
              <text y={u * 0.45} textAnchor="middle" fontSize={u * 1.3} fontWeight={800} fill="white">
                {i + 1}
              </text>
              {nomi ? (
                <text y={u * 2.6} textAnchor="middle" fontSize={u * 1} fontWeight={700} fill="white" stroke="#0f172a" strokeWidth={u * 0.25} paintOrder="stroke">
                  {p.nome}
                </text>
              ) : null}
            </g>
          </g>
        );
      })}
    </g>
  );
}

// Lo spazio di una fase: gli esercizi che si fanno nello stesso tempo, ognuno
// col suo colore, e le loro stazioni (numerate "2" o "2.1", "2.2"…) col disegno
export function SpazioFase({
  misure,
  esercizi,
  porzione,
  vista,
  evidenzia,
  className = "",
}: {
  misure: Misure;
  esercizi: Esercizio[];
  porzione?: Rettangolo | null;
  vista?: Rettangolo | null;
  evidenzia?: number; // esercizio da mettere in risalto
  className?: string;
}) {
  const v = vista ?? { x: 0, y: 0, w: misure.larghezza, h: misure.lunghezza };
  const u = unitaVista(v);
  const stazioni = stazioniDellaFase(esercizi);
  const colorate = stazioni.length > 1;
  return (
    <CampoMetri misure={misure} vista={v} className={className}>
      {porzione ? (
        <path
          d={`M0,0 H${misure.larghezza} V${misure.lunghezza} H0 Z M${porzione.x},${porzione.y} V${porzione.y + porzione.h} H${porzione.x + porzione.w} V${porzione.y} Z`}
          fill="#0f172a"
          fillOpacity={0.3}
          fillRule="evenodd"
        />
      ) : null}
      {stazioni.map((st, i) => {
        const c = colorate ? COLORI_PARTI[st.esercizio % COLORI_PARTI.length] : "#ffffff";
        const a = st.area;
        const spenta = evidenzia !== undefined && evidenzia !== st.esercizio;
        return (
          <g key={i} opacity={spenta ? 0.35 : 1}>
            {st.elementi.map((el, k) => (
              <DisegnoElemento key={k} e={el} u={u * 0.8} />
            ))}
            {a ? (
              <>
                <rect
                  x={a.x}
                  y={a.y}
                  width={a.w}
                  height={a.h}
                  fill={c}
                  fillOpacity={colorate ? 0.18 : 0}
                  stroke={c}
                  strokeWidth={u * 0.35}
                  strokeDasharray={colorate ? undefined : `${u} ${u * 0.6}`}
                />
                {colorate ? (
                  <>
                    <rect x={a.x + u * 0.4} y={a.y + u * 0.4} width={u * (1.6 + st.etichetta.length * 1.1)} height={u * 2.6} rx={u * 1.3} fill={c} />
                    <text x={a.x + u * (1.2 + st.etichetta.length * 0.55)} y={a.y + u * 2.3} textAnchor="middle" fontSize={u * 1.8} fontWeight={800} fill="white">
                      {st.etichetta}
                    </text>
                  </>
                ) : null}
              </>
            ) : null}
          </g>
        );
      })}
    </CampoMetri>
  );
}
