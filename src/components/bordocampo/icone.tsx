// Icone della partita in stile fantacalcio: pallone (gol), scarpino
// (assist), guantone rosso (autogol), cartellini, frecce di entrata e uscita.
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

export function DisegnoPallone() {
  const pent = (r: number, k: number) => [12 + r * Math.sin((k * 2 * Math.PI) / 5), 12 - r * Math.cos((k * 2 * Math.PI) / 5)].map((v) => v.toFixed(2)).join(",");
  return (
    <g>
      <circle cx="12" cy="12" r="10.5" fill="white" stroke="#0f172a" strokeWidth="1.6" />
      <polygon points={[0, 1, 2, 3, 4].map((k) => pent(4, k)).join(" ")} fill="#0f172a" />
      {[0, 1, 2, 3, 4].map((k) => {
        const [x1, y1] = pent(4, k).split(",");
        const [x2, y2] = pent(9.8, k).split(",");
        return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0f172a" strokeWidth="1.4" />;
      })}
    </g>
  );
}

// Scarpino da calcio di lato, coi tacchetti
export function DisegnoScarpino({ colore = "#0f172a" }: { colore?: string }) {
  return (
    <g>
      <path
        d="M3 9.2c0-1.1.9-2 2-2h3.3l1.4 2.1c.5.7 1.3 1.1 2.1 1.1h2.1c2.9 0 5.5 1.5 7 3.9.5.8.6 1.6.6 2.2v.6c0 .9-.7 1.6-1.6 1.6H4.6c-.9 0-1.6-.7-1.6-1.6Z"
        fill={colore}
      />
      <path d="M9.8 12.3l1.4-1.2M12.3 12.6l1.2-1.3M14.8 12.8l.9-1.4" stroke="white" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M3.6 16.4h18.2" stroke="white" strokeWidth="0.9" opacity="0.8" />
      {[5.5, 9, 15.5, 19.5].map((x) => (
        <rect key={x} x={x - 0.8} y="18.5" width="1.6" height="2" rx="0.5" fill={colore} />
      ))}
    </g>
  );
}

export function DisegnoGuanto({ colore = "#dc2626" }: { colore?: string }) {
  return (
    <g>
      <path
        d="M7 13.5V7.6a1.8 1.8 0 0 1 3.6 0V6.3a1.8 1.8 0 0 1 3.6 0v.9a1.8 1.8 0 0 1 3.6 0v2.2a1.6 1.6 0 0 1 3.2 0v5.2a5.4 5.4 0 0 1-5.4 5.4h-3.4a4.6 4.6 0 0 1-3.5-1.6L3.4 14.4a1.75 1.75 0 0 1 2.6-2.3L7 13.2"
        fill={colore}
        stroke="#450a0a"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="9.4" y="19" width="9.6" height="3.6" rx="1.2" fill="#450a0a" />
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
  return <rect x="6" y="3" width="12" height="17" rx="1.8" fill={tipo === "giallo" ? "#facc15" : "#dc2626"} stroke={tipo === "giallo" ? "#854d0e" : "#7f1d1d"} strokeWidth="1" />;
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
