import { BicepsFlexed } from "lucide-react";

// Icone sportive, a tratto come le altre icone moderne (griglia 24, tratto
// arrotondato, riempimento leggero): braccio (preparatore atletico),
// guantone (preparatore dei portieri), suola con tacchetti (piede).

type Props = { colore: string; className?: string; titolo?: string };

function Svg({ className, titolo, children }: { className: string; titolo?: string; children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      role={titolo ? "img" : undefined}
      aria-hidden={titolo ? undefined : true}
      aria-label={titolo}
    >
      {titolo ? <title>{titolo}</title> : null}
      {children}
    </svg>
  );
}

export function Braccio({ colore, className = "h-4 w-4", titolo }: Props) {
  return <BicepsFlexed color={colore} strokeWidth={2.2} className={`shrink-0 ${className}`} aria-label={titolo} aria-hidden={titolo ? undefined : true} />;
}

export function Guantone({ colore, className = "h-4 w-4", titolo }: Props) {
  return (
    <Svg className={className} titolo={titolo}>
      <g stroke={colore}>
        {/* mano: quattro dita, pollice aperto */}
        <path
          d="M7 13.5V7.6a1.8 1.8 0 0 1 3.6 0V6.3a1.8 1.8 0 0 1 3.6 0v.9a1.8 1.8 0 0 1 3.6 0v2.2a1.6 1.6 0 0 1 3.2 0v5.2a5.4 5.4 0 0 1-5.4 5.4h-3.4a4.6 4.6 0 0 1-3.5-1.6L3.4 14.4a1.75 1.75 0 0 1 2.6-2.3L7 13.2"
          fill={colore}
          fillOpacity={0.16}
        />
        <path d="M10.6 7.6v4.2M14.2 7.2v4.6M17.8 9.4v3" strokeWidth={1.6} />
        {/* polsino con lo strappo */}
        <rect x="9.4" y="19" width="9.6" height="3.6" rx="1.2" fill={colore} />
      </g>
    </Svg>
  );
}

// Suola di una scarpa da calcio vista da sotto, coi tacchetti.
// Piede destro; specchio = sinistro.
export function Suola({ colore, specchio = false, className = "h-5 w-5", titolo }: Props & { specchio?: boolean }) {
  return (
    <Svg className={className} titolo={titolo}>
      <g transform={specchio ? "translate(24 0) scale(-1 1)" : undefined}>
        <path
          d="M10.2 2C14 2 17.2 4.4 17.2 8c0 3-1.4 5.1-1.6 7.6-.2 2.4.6 3.8 0 5.2-.5 1.2-1.7 1.6-2.8 1.6-1.9 0-3.1-1-3.1-2.8 0-1.8 1.1-3.6 1.1-6 0-1.9-3.8-3.1-3.8-7.4C7 3.7 8.3 2 10.2 2Z"
          stroke={colore}
          fill={colore}
          fillOpacity={0.14}
        />
        <g fill={colore}>
          <circle cx="9.6" cy="5.4" r="1.1" />
          <circle cx="14" cy="5.2" r="1.1" />
          <circle cx="10.1" cy="9.3" r="1.1" />
          <circle cx="14.6" cy="9.4" r="1.1" />
          <circle cx="12" cy="19.2" r="1.1" />
          <circle cx="14.6" cy="19" r="1.1" />
        </g>
      </g>
    </Svg>
  );
}

// Icona del preparatore
export function IconaPreparatore({ tipo, colore, className }: { tipo: "atletico" | "portieri"; colore: string; className?: string }) {
  return tipo === "portieri" ? <Guantone colore={colore} className={className} /> : <Braccio colore={colore} className={className} />;
}
