// Piccole icone per le schede dei giocatori.

// Due impronte: quella del piede forte è colorata (entrambe se ambidestro).
export function Piedi({ piede }: { piede: string | null | undefined }) {
  const sinistro = piede === "sinistro" || piede === "ambidestro";
  const destro = piede === "destro" || piede === "ambidestro";
  const etichetta = piede ? `Piede ${piede}` : "Piede non indicato";
  return (
    <svg viewBox="0 0 40 32" className="h-7 w-9 shrink-0" role="img" aria-label={etichetta}>
      <title>{etichetta}</title>
      <Impronta x={3} attivo={sinistro} specchio />
      <Impronta x={21} attivo={destro} />
    </svg>
  );
}

function Impronta({ x, attivo, specchio }: { x: number; attivo: boolean; specchio?: boolean }) {
  const colore = attivo ? "#047857" : "#cbd5e1";
  return (
    <g transform={specchio ? `translate(${x + 16} 0) scale(-1 1)` : `translate(${x} 0)`} fill={colore}>
      {/* pianta */}
      <path d="M8 9c3.6 0 5.6 3 5.6 7.2 0 3.2-1 5-1.6 7.4-.6 2.6-1.4 6.4-4.6 6.4-2.8 0-3.9-2.6-3.9-5.6 0-2.4.9-4.3.9-6.6C4.4 14 4.5 9 8 9Z" />
      {/* dita */}
      <circle cx="12.6" cy="5.6" r="1.9" />
      <circle cx="9" cy="3.6" r="1.6" />
      <circle cx="5.8" cy="4.4" r="1.4" />
      <circle cx="3.6" cy="6.6" r="1.2" />
    </g>
  );
}

// Busto stilizzato; quando ci sarà la foto prenderà il suo posto.
export function Avatar({ foto, nome, dimensione = 40 }: { foto?: string | null; nome: string; dimensione?: number }) {
  if (foto) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={foto} alt={nome} width={dimensione} height={dimensione} className="shrink-0 rounded-full object-cover" />;
  }
  return (
    <span
      className="flex shrink-0 items-end justify-center overflow-hidden rounded-full bg-slate-200"
      style={{ width: dimensione, height: dimensione }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="h-full w-full">
        <circle cx="20" cy="15" r="7.5" fill="#94a3b8" />
        <path d="M5 40c0-9 6.7-14.5 15-14.5S35 31 35 40Z" fill="#94a3b8" />
      </svg>
    </span>
  );
}
