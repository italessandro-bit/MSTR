import type { ReactNode } from "react";
import { COLONNE, COLORI_DISEGNO, RIGHE, STILI_FRECCIA, centroCelle, type Disegno, type Punto, type StileFreccia } from "@/lib/campo";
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

// Zone e frecce disegnate, in SVG (coordinate del campo 68 x 96).
// I numeri sono quelli della legenda sotto il campo.
export function DisegniCampo({
  disegni,
  selezionato = null,
  griglia = false,
  onSeleziona,
}: {
  disegni: Disegno[];
  selezionato?: number | null;
  griglia?: boolean; // mostra la griglia delle caselle (mentre si dipinge)
  onSeleziona?: (i: number) => void;
}) {
  const W = 68;
  const H = 96;
  const cw = W / COLONNE;
  const ch = H / RIGHE;
  const px = (p: Punto) => ({ x: (p.x / 100) * W, y: (p.y / 100) * H });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="pointer-events-none absolute inset-0 h-full w-full">
      {griglia
        ? Array.from({ length: COLONNE - 1 }, (_, i) => (
            <line key={`c${i}`} x1={(i + 1) * cw} x2={(i + 1) * cw} y1={0} y2={H} stroke="white" strokeOpacity={0.12} strokeWidth={0.2} />
          )).concat(
            Array.from({ length: RIGHE - 1 }, (_, i) => (
              <line key={`r${i}`} y1={(i + 1) * ch} y2={(i + 1) * ch} x1={0} x2={W} stroke="white" strokeOpacity={0.12} strokeWidth={0.2} />
            )),
          )
        : null}
      {disegni.map((d, i) => {
        const colore = COLORI_DISEGNO[d.colore] ?? COLORI_DISEGNO[0];
        const attivo = selezionato === i;
        if (d.tipo === "zona") {
          return (
            <g key={i} opacity={selezionato === null || attivo ? 1 : 0.55}>
              {d.celle.map((c) => (
                <rect
                  key={c}
                  x={(c % COLONNE) * cw}
                  y={Math.floor(c / COLONNE) * ch}
                  width={cw}
                  height={ch}
                  fill={colore}
                  fillOpacity={0.5}
                  stroke={attivo ? "white" : "none"}
                  strokeWidth={0.25}
                />
              ))}
            </g>
          );
        }
        const a = px(d.da);
        const b = px(d.a);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const l = Math.hypot(dx, dy) || 1;
        const ux = dx / l;
        const uy = dy / l;
        // punta della freccia
        const t = 2.4;
        const fine = { x: b.x - ux * t * 0.8, y: b.y - uy * t * 0.8 };
        const punta = `${b.x},${b.y} ${b.x - ux * t - uy * t * 0.55},${b.y - uy * t + ux * t * 0.55} ${b.x - ux * t + uy * t * 0.55},${b.y - uy * t - ux * t * 0.55}`;
        let percorso = `M${a.x},${a.y} L${fine.x},${fine.y}`;
        if (d.stile === "conduzione") {
          const passi = Math.max(2, Math.floor((l - t) / 1.6));
          const pezzi = [`M${a.x},${a.y}`];
          for (let k = 1; k <= passi; k++) {
            const f = k / passi;
            const o = k === passi ? 0 : (k % 2 ? 0.9 : -0.9);
            pezzi.push(`L${a.x + (fine.x - a.x) * f - uy * o},${a.y + (fine.y - a.y) * f + ux * o}`);
          }
          percorso = pezzi.join(" ");
        }
        return (
          <g key={i} opacity={selezionato === null || attivo ? 1 : 0.55}>
            {attivo ? <path d={percorso} stroke="white" strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
            <path
              d={percorso}
              stroke={colore}
              strokeWidth={0.8}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={d.stile === "movimento" ? "1.6 1.2" : undefined}
            />
            <polygon points={punta} fill={colore} />
          </g>
        );
      })}
      {disegni.map((d, i) => {
        const c = d.tipo === "zona" ? px(centroCelle(d.celle)) : px({ x: (d.da.x + d.a.x) / 2, y: (d.da.y + d.a.y) / 2 });
        return (
          <g
            key={`n${i}`}
            onClick={onSeleziona ? () => onSeleziona(i) : undefined}
            className={onSeleziona ? "pointer-events-auto cursor-pointer" : undefined}
          >
            <circle cx={c.x} cy={c.y} r={2.3} fill="#0f172a" stroke={COLORI_DISEGNO[d.colore] ?? "white"} strokeWidth={0.5} />
            <text x={c.x} y={c.y + 1.1} textAnchor="middle" fontSize={3} fontWeight={800} fill="white">
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// Legenda numerata dei disegni
export function LegendaDisegni({ disegni }: { disegni: Disegno[] }) {
  if (!disegni.length) return null;
  return (
    <ol className="mt-1.5 space-y-0.5 text-[11px] leading-tight">
      {disegni.map((d, i) => (
        <li key={i} className="flex gap-1.5">
          <span
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-black text-white"
            style={{ backgroundColor: "#0f172a", boxShadow: `inset 0 0 0 1.5px ${COLORI_DISEGNO[d.colore]}` }}
          >
            {i + 1}
          </span>
          <span>{d.testo || <span className="text-slate-400">{d.tipo === "zona" ? "Zona" : nomeStile(d.stile)}</span>}</span>
        </li>
      ))}
    </ol>
  );
}

function nomeStile(s: StileFreccia) {
  return STILI_FRECCIA.find((x) => x.id === s)?.nome ?? "Freccia";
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
