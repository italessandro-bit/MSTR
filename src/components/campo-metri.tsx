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

// Un elemento disegnato (attrezzo, giocatore, freccia, zona)
export function DisegnoElemento({ e, u, selezionato = false }: { e: Elemento; u: number; selezionato?: boolean }) {
  const alone = selezionato ? { stroke: "#fde047", strokeWidth: u * 0.35 } : {};
  switch (e.t) {
    case "giocatore": {
      const bianco = e.c === "bianco" || e.c === "giallo";
      return (
        <g>
          <circle cx={e.x} cy={e.y} r={u * 0.95} fill={COLORI_GIOCATORE[e.c]} stroke="#0f172a" strokeWidth={u * 0.12} {...alone} />
          {e.n ? (
            <text x={e.x} y={e.y + u * 0.38} textAnchor="middle" fontSize={u * 1.05} fontWeight={800} fill={bianco ? "#0f172a" : "white"}>
              {e.n}
            </text>
          ) : null}
        </g>
      );
    }
    case "cono": {
      const c = COLORI_ATTREZZO[e.c ?? 0];
      return <polygon points={`${e.x},${e.y - u * 0.9} ${e.x - u * 0.6},${e.y + u * 0.55} ${e.x + u * 0.6},${e.y + u * 0.55}`} fill={c} stroke="#0f172a" strokeWidth={u * 0.08} {...alone} />;
    }
    case "cinesino":
      return <ellipse cx={e.x} cy={e.y} rx={u * 0.55} ry={u * 0.32} fill={COLORI_ATTREZZO[e.c ?? 0]} stroke="#0f172a" strokeWidth={u * 0.08} {...alone} />;
    case "paletto":
      return (
        <g>
          <line x1={e.x} y1={e.y - u * 1.3} x2={e.x} y2={e.y + u * 0.3} stroke={COLORI_ATTREZZO[e.c ?? 0]} strokeWidth={u * 0.3} strokeLinecap="round" />
          <circle cx={e.x} cy={e.y + u * 0.3} r={u * 0.25} fill="#0f172a" {...alone} />
        </g>
      );
    case "ostacolo":
      return (
        <path
          d={`M${e.x - u * 0.8},${e.y + u * 0.3} L${e.x - u * 0.8},${e.y - u * 0.4} L${e.x + u * 0.8},${e.y - u * 0.4} L${e.x + u * 0.8},${e.y + u * 0.3}`}
          fill="none"
          stroke={selezionato ? "#fde047" : COLORI_ATTREZZO[e.c ?? 0]}
          strokeWidth={u * 0.22}
        />
      );
    case "palla":
      return <circle cx={e.x} cy={e.y} r={u * 0.42} fill="white" stroke="#0f172a" strokeWidth={u * 0.12} {...alone} />;
    case "porta":
    case "porticina": {
      const larga = e.t === "porta" ? Math.max(u * 3, 5) : Math.max(u * 2, 2);
      const fondo = larga * 0.28;
      return (
        <g transform={`rotate(${e.r} ${e.x} ${e.y})`}>
          <rect x={e.x - larga / 2} y={e.y - fondo} width={larga} height={fondo} fill="white" fillOpacity={0.25} stroke={selezionato ? "#fde047" : "white"} strokeWidth={u * 0.2} />
          <line x1={e.x - larga / 2} y1={e.y} x2={e.x + larga / 2} y2={e.y} stroke="white" strokeWidth={u * 0.3} />
        </g>
      );
    }
    case "zona":
      return (
        <rect
          x={e.x}
          y={e.y}
          width={e.w}
          height={e.h}
          fill={COLORI_ATTREZZO[e.c ?? 0]}
          fillOpacity={0.18}
          stroke={selezionato ? "#fde047" : COLORI_ATTREZZO[e.c ?? 0]}
          strokeWidth={u * 0.18}
          strokeDasharray={`${u * 0.6} ${u * 0.4}`}
        />
      );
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
