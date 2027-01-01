import type { ReactNode } from "react";
import { COLONNE, RIGHE } from "@/lib/campo";
import { moduliPer } from "@/lib/bordocampo/moduli";

// Campo da calcio verticale, lo stesso in tutta l'app (Bordocampo, tattiche,
// piano gara). Il contenuto si sovrappone in coordinate percentuali.
export function CampoCalcio({
  children,
  className = "",
  piccolo = false,
}: {
  children?: ReactNode;
  className?: string;
  piccolo?: boolean; // segnature più sottili per le miniature
}) {
  const linea = piccolo ? "border border-white/45" : "border-2 border-white/40";
  const bordo = piccolo ? "inset-1" : "inset-2";
  return (
    <div className={`relative aspect-[68/96] overflow-hidden bg-emerald-700 ${piccolo ? "rounded-lg" : "rounded-2xl shadow-inner"} ${className}`}>
      <div className={`pointer-events-none absolute ${bordo} rounded-md ${linea}`} />
      <div className={`pointer-events-none absolute left-1 right-1 top-1/2 ${piccolo ? "border-t" : "border-t-2"} border-white/40`} />
      <div className={`pointer-events-none absolute left-1/2 top-1/2 h-[18%] w-[26%] -translate-x-1/2 -translate-y-1/2 rounded-full ${linea}`} />
      <div className={`pointer-events-none absolute left-1/2 ${piccolo ? "top-1" : "top-2"} h-[15%] w-[56%] -translate-x-1/2 border-t-0 ${linea}`} />
      <div className={`pointer-events-none absolute ${piccolo ? "bottom-1" : "bottom-2"} left-1/2 h-[15%] w-[56%] -translate-x-1/2 border-b-0 ${linea}`} />
      {children}
    </div>
  );
}

// Griglia delle zone con le celle colorate. colori: cella -> classe di sfondo
export function ZoneCampo({
  colori,
  onTocca,
  griglia = false,
}: {
  colori: Record<number, string>;
  onTocca?: (cella: number) => void;
  griglia?: boolean; // mostra le linee della griglia
}) {
  return (
    <div
      className="absolute inset-0 grid"
      style={{ gridTemplateColumns: `repeat(${COLONNE}, 1fr)`, gridTemplateRows: `repeat(${RIGHE}, 1fr)` }}
    >
      {Array.from({ length: COLONNE * RIGHE }, (_, i) => {
        const classi = `${colori[i] ?? ""} ${griglia ? "outline outline-1 outline-white/15" : ""}`;
        return onTocca ? (
          <button key={i} type="button" onClick={() => onTocca(i)} className={`${classi} active:opacity-70`} aria-label={`Zona ${i + 1}`} />
        ) : (
          <span key={i} className={classi} />
        );
      })}
    </div>
  );
}

// Formazione di un modulo: un pallino per posizione
export function FormazioneCampo({
  modulo,
  giocatori,
  posti: personalizzati,
  tono = "bianco",
}: {
  modulo: string | null;
  giocatori: number;
  posti?: { sigla: string; x: number; y: number }[]; // posizioni personalizzate
  tono?: "bianco" | "scuro";
}) {
  const posti = personalizzati ?? (modulo ? moduliPer(giocatori).find((x) => x.nome === modulo)?.posti : null);
  if (!posti) return null;
  return (
    <>
      {posti.map((p, i) => (
        <span
          key={i}
          style={{ left: `${p.x}%`, top: `${p.y}%` }}
          className={`absolute flex h-[9%] w-[13%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[7px] font-black shadow ${
            tono === "bianco" ? "bg-white text-emerald-800" : "bg-slate-900 text-white"
          }`}
        >
          {p.sigla}
        </span>
      ))}
    </>
  );
}
