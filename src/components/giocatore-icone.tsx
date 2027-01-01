import { ScarpaCalcio } from "@/components/icone-sport";

// Piccole icone per le schede dei giocatori.

// Due scarpe da calcio: quella del piede forte è colorata (entrambe se ambidestro).
export function Piedi({ piede }: { piede: string | null | undefined }) {
  const sinistro = piede === "sinistro" || piede === "ambidestro";
  const destro = piede === "destro" || piede === "ambidestro";
  const etichetta = piede ? `Piede ${piede}` : "Piede non indicato";
  return (
    <svg viewBox="0 0 50 16" className="h-6 w-[4.7rem] shrink-0" role="img" aria-label={etichetta}>
      <title>{etichetta}</title>
      <ScarpaCalcio x={0} specchio colore={sinistro ? "#047857" : "#cbd5e1"} />
      <ScarpaCalcio x={26} colore={destro ? "#047857" : "#cbd5e1"} />
    </svg>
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
