"use client";

import { CampoMetri } from "@/components/campo-metri";
import type { Misure } from "@/lib/seduta";
import { DisegnoCartellino, DisegnoFreccia, DisegnoGuanto, DisegnoPallone, DisegnoRigoreSbagliato, DisegnoScarpino } from "./icone";

// Una pedina sul campo. x e y in percentuale del campo, con la nostra porta in basso.
export type Pedina = {
  chiave: string;
  squadra?: "noi" | "loro";
  portiere?: boolean;
  x: number;
  y: number;
  colore: string;
  testoColore: string;
  testo: string;
  etichetta?: string;
  vuota?: boolean; // posizione libera (tratteggiata)
  sbiadita?: boolean; // espulso
  selezionata?: boolean;
  segni?: { gol?: number; assist?: number; autogol?: number; rigoriSbagliati?: number; rigoriParati?: number; cartellino?: "giallo" | "rosso" | "doppio"; entrato?: boolean };
  onTocca?: () => void;
};

// Campo della partita disegnato con le sue misure (se inserite), per intero.
// Le posizioni sono quelle dei moduli. Con le due squadre insieme ("sfalsa")
// le linee si spostano un po' in verticale per non sovrapporsi: i nostri
// reparti scendono, i loro salgono, così i nostri attaccanti stanno appena
// davanti ai loro difensori, i centrocampisti si affrontano sfalsati e i loro
// attaccanti stanno davanti ai nostri difensori. I portieri restano in porta.
export function CampoPartita({ misure, pedine, sfalsa = false, className = "" }: { misure: Misure; pedine: Pedina[]; sfalsa?: boolean; className?: string }) {
  const W = misure.larghezza;
  const L = misure.lunghezza;
  // grandezza delle pedine: segue la larghezza del campo, così restano uguali sullo schermo
  const r = W * (pedine.length > 14 ? 0.047 : 0.054);
  const d = sfalsa ? Math.max(r * 1.25, L * 0.045) : 0;
  const posizioni = distanzia(
    pedine.map((p) => {
      const y = (p.y / 100) * L;
      const sposta = !sfalsa || p.portiere ? 0 : p.squadra === "noi" ? d : p.squadra === "loro" ? -d : 0;
      return { x: (p.x / 100) * W, y: Math.min(L - r, Math.max(r, y + sposta)) };
    }),
    r,
    W,
  );
  return (
    <CampoMetri misure={misure} vista={null} className={className} style={{ touchAction: "manipulation" }}>
      {pedine.map((p, i) => (
        <Pedina1 key={p.chiave} p={p} x={posizioni[i].x} y={posizioni[i].y} r={r} />
      ))}
    </CampoMetri>
  );
}

// Allontana le pedine che si sovrappongono (le coppie si toccano appena e restano)
function distanzia(punti: { x: number; y: number }[], r: number, W: number) {
  const p = punti.map((q) => ({ ...q }));
  const minimo = r * 1.9;
  for (let giro = 0; giro < 20; giro++) {
    let mosso = false;
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        const dx = p[j].x - p[i].x;
        const dy = p[j].y - p[i].y;
        const d = Math.hypot(dx, dy);
        if (d < minimo) {
          const spinta = (minimo - d) / 2 + 0.01;
          const ux = d ? dx / d : i % 2 ? 1 : -1;
          const uy = d ? dy / d : 0;
          p[i].x -= ux * spinta;
          p[i].y -= uy * spinta;
          p[j].x += ux * spinta;
          p[j].y += uy * spinta;
          mosso = true;
        }
      }
    for (const q of p) q.x = Math.min(W - r, Math.max(r, q.x));
    if (!mosso) break;
  }
  return p;
}

function Pedina1({ p, x, y, r }: { p: Pedina; x: number; y: number; r: number }) {
  const s = r * 1.05; // lato delle icone
  const icone: React.ReactNode[] = [];
  const metti = (n: number | undefined, f: () => React.ReactNode, k: string) => {
    for (let i = 0; i < Math.min(n ?? 0, 4); i++) icone.push(<g key={`${k}${i}`}>{f()}</g>);
  };
  metti(p.segni?.gol, () => <DisegnoPallone />, "g");
  metti(p.segni?.assist, () => <DisegnoScarpino />, "a");
  metti(p.segni?.autogol, () => <DisegnoPallone rosso />, "ag");
  metti(p.segni?.rigoriSbagliati, () => <DisegnoRigoreSbagliato />, "rs");
  metti(p.segni?.rigoriParati, () => <DisegnoGuanto />, "rp");
  const larghe = icone.length * s * 0.92;
  return (
    <g onClick={p.onTocca} style={{ cursor: p.onTocca ? "pointer" : undefined }}>
      {/* area di tocco più larga della pedina */}
      <circle cx={x} cy={y} r={r * 1.5} fill="transparent" />
      <g opacity={p.sbiadita ? 0.4 : 1}>
      {p.selezionata ? <circle cx={x} cy={y} r={r * 1.35} fill="#fde047" fillOpacity={0.45} stroke="#fde047" strokeWidth={r * 0.12} /> : null}
      {p.vuota ? (
        <>
          <circle cx={x} cy={y} r={r * 0.85} fill="#0f172a" fillOpacity={0.25} stroke="white" strokeOpacity={0.85} strokeWidth={r * 0.08} strokeDasharray={`${r * 0.25} ${r * 0.18}`} />
          <text x={x} y={y + r * 0.22} textAnchor="middle" fontSize={r * 0.58} fontWeight={800} fill="white">
            {p.testo}
          </text>
        </>
      ) : (
        <>
          <ellipse cx={x + r * 0.1} cy={y + r * 0.2} rx={r} ry={r * 0.95} fill="#000" fillOpacity={0.28} />
          <circle cx={x} cy={y} r={r} fill={p.colore} stroke={p.testoColore === "#ffffff" ? "rgba(255,255,255,0.9)" : "#0f172a"} strokeWidth={r * 0.1} />
          <text x={x} y={y + r * 0.36} textAnchor="middle" fontSize={r * (p.testo.length > 2 ? 0.8 : 1.02)} fontWeight={900} fill={p.testoColore}>
            {p.testo}
          </text>
        </>
      )}
      {p.etichetta ? (
        <text
          x={x}
          y={y + r * 1.75}
          textAnchor="middle"
          fontSize={r * 0.6}
          fontWeight={700}
          fill="white"
          stroke="rgba(15,23,42,0.55)"
          strokeWidth={r * 0.14}
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {p.etichetta}
        </text>
      ) : null}
      </g>
      {/* gol, assist e autogol sopra la pedina */}
      {icone.map((ic, i) => (
        <g key={i} transform={`translate(${x - larghe / 2 + i * s * 0.92} ${y - r - s * 0.85}) scale(${s / 24})`}>
          {ic}
        </g>
      ))}
      {p.segni?.cartellino ? (
        <g transform={`translate(${x + r * 0.3} ${y - r * 1.15}) scale(${(s * 1.15) / 24})`}>
          <DisegnoCartellino tipo={p.segni.cartellino} />
        </g>
      ) : null}
      {p.segni?.entrato ? (
        <g transform={`translate(${x - r * 1.4} ${y - r * 1.1}) scale(${(s * 0.85) / 24})`}>
          <DisegnoFreccia verso="entra" />
        </g>
      ) : null}
    </g>
  );
}
