import type { ReactNode } from "react";
import { COLORI_ATTREZZO, COLORI_GIOCATORE, type Elemento, type Misure, type Rettangolo } from "@/lib/seduta";

// Campo in metri, in SVG: segnature vere (aree, cerchio, dischetti) in scala.
// "vista" è la parte di campo mostrata (per disegnare in una porzione).
export function CampoMetri({
  misure,
  vista,
  children,
  className = "",
  svgRef,
  ...eventi
}: {
  misure: Misure;
  vista?: Rettangolo | null;
  children?: ReactNode;
  className?: string;
  svgRef?: React.Ref<SVGSVGElement>;
} & Omit<React.SVGProps<SVGSVGElement>, "ref" | "children" | "className">) {
  const { lunghezza: L, larghezza: W } = misure;
  const v = vista ?? { x: 0, y: 0, w: W, h: L };
  const bordo = Math.max(v.w, v.h) * 0.04;
  const vb = `${v.x - bordo} ${v.y - bordo} ${v.w + bordo * 2} ${v.h + bordo * 2}`;
  // Aree in scala per i campi piccoli
  const k = Math.min(1, W / 68, L / 105);
  const area = { w: 40.3 * k, h: 16.5 * k };
  const piccola = { w: 18.3 * k, h: 5.5 * k };
  const linea = Math.max(0.12, Math.max(v.w, v.h) / 350);
  const tratto = { stroke: "white", strokeOpacity: 0.75, strokeWidth: linea, fill: "none" } as const;
  return (
    <svg ref={svgRef} viewBox={vb} className={`block touch-none select-none ${className}`} {...eventi}>
      <rect x={v.x - bordo} y={v.y - bordo} width={v.w + bordo * 2} height={v.h + bordo * 2} fill="#047857" />
      {/* strisce del taglio dell'erba */}
      {Array.from({ length: 10 }, (_, i) =>
        i % 2 ? <rect key={i} x={0} y={(L / 10) * i} width={W} height={L / 10} fill="white" fillOpacity={0.035} /> : null,
      )}
      <rect x={0} y={0} width={W} height={L} {...tratto} />
      <line x1={0} y1={L / 2} x2={W} y2={L / 2} {...tratto} />
      <circle cx={W / 2} cy={L / 2} r={9.15 * k} {...tratto} />
      <circle cx={W / 2} cy={L / 2} r={linea * 1.5} fill="white" fillOpacity={0.75} />
      {[0, 1].map((lato) => {
        const y0 = lato ? L : 0;
        const dir = lato ? -1 : 1;
        return (
          <g key={lato}>
            <rect x={(W - area.w) / 2} y={lato ? L - area.h : 0} width={area.w} height={area.h} {...tratto} />
            <rect x={(W - piccola.w) / 2} y={lato ? L - piccola.h : 0} width={piccola.w} height={piccola.h} {...tratto} />
            <circle cx={W / 2} cy={y0 + dir * 11 * k} r={linea * 1.5} fill="white" fillOpacity={0.75} />
            <rect x={W / 2 - 3.66 * k} y={lato ? L : -1.2 * k} width={7.32 * k} height={1.2 * k} {...tratto} />
          </g>
        );
      })}
      {children}
    </svg>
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
