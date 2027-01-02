import { useId } from "react";

// Icone della partita in stile fantacalcio: pallone (gol), scarpino
// (assist), pallone rosso (autogol), pallone con crocetta (rigore
// sbagliato), guantone (rigore parato), cartellini, frecce di entrata e uscita.
// Disegnate su una griglia 24×24: si usano sia nelle pagine (Icona…) sia
// dentro il campo SVG (Segno…, già posizionate e scalate).

type P = { className?: string; titolo?: string };

function Svg({ className = "h-5 w-5", titolo, children }: P & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} role={titolo ? "img" : undefined} aria-hidden={titolo ? undefined : true} aria-label={titolo}>
      {titolo ? <title>{titolo}</title> : null}
      {children}
    </svg>
  );
}

// Pallone classico a pentagoni neri, come nelle pagelle del fantacalcio
export function DisegnoPallone({ rosso = false }: { rosso?: boolean }) {
  // autogol: pallone rosso
  const colore = rosso ? "#7f1d1d" : "#111827";
  const id = useId();
  const punto = (cx: number, cy: number, r: number, gradi: number) => {
    const a = (gradi * Math.PI) / 180;
    return `${(cx + r * Math.sin(a)).toFixed(2)},${(cy - r * Math.cos(a)).toFixed(2)}`;
  };
  const pentagono = (cx: number, cy: number, r: number, rot: number) => [0, 1, 2, 3, 4].map((k) => punto(cx, cy, r, rot + k * 72)).join(" ");
  return (
    <g>
      <defs>
        <clipPath id={id}>
          <circle cx="12" cy="12" r="10.6" />
        </clipPath>
        <radialGradient id={`${id}l`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor={rosso ? "#f87171" : "#ffffff"} />
          <stop offset="1" stopColor={rosso ? "#dc2626" : "#d1d5db"} />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="10.6" fill={`url(#${id}l)`} />
      <g clipPath={`url(#${id})`} fill={colore} stroke={colore} strokeLinejoin="round">
        <polygon points={pentagono(12, 12, 3.9, 0)} strokeWidth="0.6" />
        {[0, 1, 2, 3, 4].map((k) => {
          const a = 36 + k * 72;
          const [cx, cy] = punto(12, 12, 11.6, a).split(",").map(Number);
          const [x1, y1] = punto(12, 12, 3.9, k * 72).split(",");
          const [x2, y2] = punto(12, 12, 7.6, k * 72).split(",");
          const [x3, y3] = punto(12, 12, 9.6, k * 72 - 14).split(",");
          const [x4, y4] = punto(12, 12, 9.6, k * 72 + 14).split(",");
          return (
            <g key={k}>
              <polygon points={pentagono(cx, cy, 3.6, a + 180)} strokeWidth="0.6" />
              <polyline points={`${x3},${y3} ${x2},${y2} ${x4},${y4}`} fill="none" strokeWidth="0.9" />
              <line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth="0.9" />
            </g>
          );
        })}
      </g>
      <circle cx="12" cy="12" r="10.6" fill="none" stroke={colore} strokeWidth="1.3" />
    </g>
  );
}

// Scarpino da calcio di profilo: tomaia scura, banda bianca, lacci, tacchetti
export function DisegnoScarpino({ colore = "#1e3a8a" }: { colore?: string }) {
  return (
    <g>
      <path
        d="M2.4 15.6V8.9c0-1 .8-1.8 1.8-1.8h2.4c.7 0 1.2.4 1.5 1l1 1.9c.4.8 1.2 1.3 2.1 1.3h2.6c4 0 7.3 1.6 8.6 4 .3.5.3 1 .3 1.5v.5c0 .7-.6 1.3-1.3 1.3H3.7c-.7 0-1.3-.6-1.3-1.3Z"
        fill={colore}
        stroke="#0b1020"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <path d="M4.6 15.3c3.5-2.2 9.4-2.6 14.6-.8" stroke="white" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M9.4 10.6l1.6-1.1M11.6 11.2l1.4-1.3M13.9 11.5l1.1-1.4" stroke="white" strokeWidth="1.1" strokeLinecap="round" />
      <rect x="2.6" y="17.3" width="19.8" height="1.5" rx="0.75" fill="#0b1020" />
      {[4.6, 8, 14.5, 18.2, 21].map((x) => (
        <path key={x} d={`M${x - 0.9} 18.6h1.8l-.35 1.9h-1.1Z`} fill="#64748b" />
      ))}
    </g>
  );
}

// Guantone rosso (autogol)
export function DisegnoGuanto({ colore = "#16a34a" }: { colore?: string }) {
  return (
    <g>
      <path
        d="M6.6 13.6V7.4a1.75 1.75 0 0 1 3.5 0V5.9a1.75 1.75 0 0 1 3.5 0v.7a1.75 1.75 0 0 1 3.5 0v1.9a1.6 1.6 0 0 1 3.2 0v5.5a5.2 5.2 0 0 1-5.2 5.2h-3.5a4.5 4.5 0 0 1-3.4-1.5l-4.6-5.2a1.7 1.7 0 0 1 2.5-2.3l.5.6"
        fill={colore}
        stroke="#14532d"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path d="M10.1 7.4v4.2M13.6 6.6v5M17.1 8.5v3.6" stroke="#14532d" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
      <path d="M8.2 11.2h12" stroke="white" strokeWidth="1.2" opacity="0.55" />
      <rect x="9.2" y="19" width="10" height="3.6" rx="1.2" fill="#111827" />
      <path d="M11 20.8h6.4" stroke="white" strokeWidth="0.9" opacity="0.7" />
    </g>
  );
}

// Rigore sbagliato: pallone con la crocetta rossa
export function DisegnoRigoreSbagliato() {
  return (
    <g>
      <g transform="translate(0 0) scale(0.86)">
        <DisegnoPallone />
      </g>
      <circle cx="17.6" cy="17.6" r="5.6" fill="#dc2626" stroke="white" strokeWidth="1.4" />
      <path d="M15.4 15.4l4.4 4.4M19.8 15.4l-4.4 4.4" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

export function DisegnoCartellino({ tipo }: { tipo: "giallo" | "rosso" | "doppio" }) {
  if (tipo === "doppio")
    return (
      <g>
        <rect x="3" y="3" width="11" height="15" rx="1.6" fill="#facc15" stroke="#854d0e" strokeWidth="1" transform="rotate(-12 8.5 10.5)" />
        <rect x="9" y="6" width="11" height="15" rx="1.6" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1" transform="rotate(8 14.5 13.5)" />
      </g>
    );
  return (
    <g>
      <rect x="6" y="3" width="12" height="17" rx="2" fill={tipo === "giallo" ? "#facc15" : "#dc2626"} stroke={tipo === "giallo" ? "#a16207" : "#7f1d1d"} strokeWidth="1" />
      <path d="M8 5.2h5.5L8 14Z" fill="white" opacity="0.35" />
    </g>
  );
}

export function DisegnoFreccia({ verso }: { verso: "entra" | "esce" }) {
  const colore = verso === "entra" ? "#16a34a" : "#dc2626";
  return (
    <g>
      <circle cx="12" cy="12" r="11" fill={colore} />
      <path d={verso === "entra" ? "M12 18V6.5M7 11l5-5 5 5" : "M12 6v11.5M7 13l5 5 5-5"} stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </g>
  );
}

// Versioni per le pagine
export const IconaPallone = (p: P) => (
  <Svg {...p}>
    <DisegnoPallone />
  </Svg>
);
export const IconaScarpino = (p: P) => (
  <Svg {...p}>
    <DisegnoScarpino />
  </Svg>
);
export const IconaAutogol = (p: P) => (
  <Svg {...p}>
    <DisegnoPallone rosso />
  </Svg>
);
export const IconaRigoreSbagliato = (p: P) => (
  <Svg {...p}>
    <DisegnoRigoreSbagliato />
  </Svg>
);
export const IconaRigoreParato = (p: P) => (
  <Svg {...p}>
    <DisegnoGuanto />
  </Svg>
);
export const IconaCartellino = ({ tipo, ...p }: P & { tipo: "giallo" | "rosso" | "doppio" }) => (
  <Svg {...p}>
    <DisegnoCartellino tipo={tipo} />
  </Svg>
);
export const IconaFreccia = ({ verso, ...p }: P & { verso: "entra" | "esce" }) => (
  <Svg {...p}>
    <DisegnoFreccia verso={verso} />
  </Svg>
);
// Sostituzione: freccia verde che entra, rossa che esce
export const IconaCambio = (p: P) => (
  <Svg {...p}>
    <path d="M8 20V6M4 10l4-4 4 4" stroke="#16a34a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d="M16 4v14M12 14l4 4 4-4" stroke="#dc2626" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </Svg>
);
// Maglia (per i colori delle squadre)
export const IconaMaglia = ({ colore, ...p }: P & { colore: string }) => (
  <Svg {...p}>
    <path d="M8 3 3.5 5.5 2 10l3 1.2V21h14v-9.8l3-1.2-1.5-4.5L16 3c-.6 1.5-2.1 2.5-4 2.5S8.6 4.5 8 3Z" fill={colore} stroke="#0f172a" strokeWidth="1.3" strokeLinejoin="round" />
  </Svg>
);
