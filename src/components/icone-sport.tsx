// Icone sportive disegnate: scarpa da corsa (preparatore atletico),
// guantone (preparatore dei portieri), scarpa da calcio (piede).

type Props = { colore: string; className?: string; titolo?: string };

export function ScarpaCorsa({ colore, className = "h-4 w-5", titolo }: Props) {
  return (
    <svg viewBox="0 0 24 16" className={`shrink-0 ${className}`} role={titolo ? "img" : undefined} aria-hidden={titolo ? undefined : true} aria-label={titolo}>
      {titolo ? <title>{titolo}</title> : null}
      {/* tomaia */}
      <path d="M1.8 11.6C1.8 8 3 5.4 5.2 4.2l3-1.1c.9 1.8 2.5 3 4.5 3.5l5.4 1.4c2.7.7 4.2 2 4.4 3.9v.9H1.8Z" fill={colore} />
      {/* lacci */}
      <path d="M8.6 5.2l1.6-1.3M10.2 6.2l1.6-1.3M11.9 6.9l1.5-1.2" stroke="white" strokeWidth="0.9" strokeLinecap="round" />
      {/* baffo */}
      <path d="M4.5 9.4c3.2.6 7.4.5 11.4-.8" stroke="white" strokeWidth="0.9" fill="none" strokeLinecap="round" opacity="0.9" />
      {/* suola ammortizzata */}
      <path d="M1.4 12.2h21.4c.2 1.6-.6 2.6-2.2 2.6H3.2c-1.3 0-2-1-1.8-2.6Z" fill="white" stroke={colore} strokeWidth="0.7" />
    </svg>
  );
}

export function Guantone({ colore, className = "h-4 w-4", titolo }: Props) {
  return (
    <svg viewBox="0 0 20 24" className={`shrink-0 ${className}`} role={titolo ? "img" : undefined} aria-hidden={titolo ? undefined : true} aria-label={titolo}>
      {titolo ? <title>{titolo}</title> : null}
      <g fill={colore}>
        {/* dita */}
        <rect x="4.2" y="3" width="3" height="9" rx="1.5" />
        <rect x="7.5" y="1.2" width="3" height="10" rx="1.5" />
        <rect x="10.8" y="1.8" width="3" height="10" rx="1.5" />
        <rect x="14" y="4" width="2.8" height="8.5" rx="1.4" />
        {/* pollice */}
        <rect x="0.6" y="9.6" width="3" height="7.4" rx="1.5" transform="rotate(-32 2.1 13.3)" />
        {/* palmo */}
        <path d="M4.2 9h12.6v6.6c0 2.6-1.8 4.2-4.4 4.2H8.4c-2.5 0-4.2-1.7-4.2-4.2Z" />
      </g>
      {/* polsino */}
      <rect x="5" y="19" width="11" height="4.2" rx="1" fill="white" stroke={colore} strokeWidth="0.9" />
      <path d="M7.4 21.1h6.2" stroke={colore} strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  );
}

// Scarpa da calcio vista di lato (punta a destra; specchio = punta a sinistra)
export function ScarpaCalcio({ colore, specchio = false, x = 0 }: { colore: string; specchio?: boolean; x?: number }) {
  return (
    <g transform={specchio ? `translate(${x + 24} 0) scale(-1 1)` : `translate(${x} 0)`}>
      <path d="M2.2 11C2.2 7.6 3.3 5 5.4 3.8l3-.8c.9 1.8 2.4 3 4.4 3.6l5.6 1.6c2.6.7 4 1.9 4 3.5V12H2.2Z" fill={colore} />
      <path d="M8.8 4.9l1.5-1.2M10.4 5.9l1.5-1.2M12 6.6l1.4-1.1" stroke="white" strokeWidth="0.9" strokeLinecap="round" />
      <rect x="1.8" y="11.8" width="21" height="1.6" rx="0.8" fill={colore} />
      {/* tacchetti */}
      <g fill={colore}>
        <rect x="3.2" y="13" width="1.8" height="2.2" rx="0.4" />
        <rect x="6.8" y="13" width="1.8" height="2.2" rx="0.4" />
        <rect x="14" y="13" width="1.8" height="2.2" rx="0.4" />
        <rect x="17.4" y="13" width="1.8" height="2.2" rx="0.4" />
        <rect x="20.6" y="13" width="1.6" height="2" rx="0.4" />
      </g>
    </g>
  );
}

// Icona del preparatore
export function IconaPreparatore({ tipo, colore, className }: { tipo: "atletico" | "portieri"; colore: string; className?: string }) {
  return tipo === "portieri" ? <Guantone colore={colore} className={className} /> : <ScarpaCorsa colore={colore} className={className} />;
}
