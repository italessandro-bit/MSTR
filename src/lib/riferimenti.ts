import { segnatureDelCampo } from "@/lib/disegno-campo";
import type { Parte } from "@/lib/configurazioni";
import { lineeDi, type Misure, type Rettangolo } from "@/lib/seduta";

// Linee di riferimento del campo, a cui si appoggiano o tra cui si
// centrano le parti di una configurazione. asse "x" = linee verticali
// (valore = distanza dalla linea laterale sinistra), "y" = orizzontali
// (distanza dalla linea di fondo alta).
export type Asse = "x" | "y";
export type Riferimento = { v: number; nome: string };
export type Riferimenti = Record<Asse, Riferimento[]>;

const f = (n: number) => (Math.round(n * 10) / 10).toString().replace(".", ",");

export function riferimentiCampo(m: Misure, parti: Parte[], esclusa: number | null): Riferimenti {
  const W = m.larghezza;
  const L = m.lunghezza;
  const s = segnatureDelCampo(lineeDi(m), W, L);
  const x: Riferimento[] = [
    { v: 0, nome: "Linea laterale sinistra" },
    { v: W, nome: "Linea laterale destra" },
    { v: W / 2, nome: "Asse del campo (centro)" },
  ];
  const y: Riferimento[] = [
    { v: 0, nome: "Linea di fondo alta" },
    { v: L, nome: "Linea di fondo bassa" },
    { v: L / 2, nome: "Linea di metà campo" },
  ];
  if (s.grande) {
    x.push({ v: (W - s.grande.w) / 2, nome: "Area di rigore, lato sinistro" }, { v: (W + s.grande.w) / 2, nome: "Area di rigore, lato destro" });
    y.push({ v: s.grande.h, nome: "Limite dell'area alta" }, { v: L - s.grande.h, nome: "Limite dell'area bassa" });
  }
  if (s.piccola) {
    x.push({ v: (W - s.piccola.w) / 2, nome: "Area piccola, lato sinistro" }, { v: (W + s.piccola.w) / 2, nome: "Area piccola, lato destro" });
    y.push({ v: s.piccola.h, nome: "Limite dell'area piccola alta" }, { v: L - s.piccola.h, nome: "Limite dell'area piccola bassa" });
  }
  parti.forEach((p, i) => {
    if (i === esclusa) return;
    const a = p.area;
    x.push({ v: a.x, nome: `${p.nome}, lato sinistro` }, { v: a.x + a.w, nome: `${p.nome}, lato destro` });
    y.push({ v: a.y, nome: `${p.nome}, lato alto` }, { v: a.y + a.h, nome: `${p.nome}, lato basso` });
  });
  // una sola voce per posizione (vince la prima: le linee del campo)
  const pulisci = (l: Riferimento[]) =>
    l
      .filter((r, i) => l.findIndex((o) => Math.abs(o.v - r.v) < 0.05) === i)
      .map((r) => ({ v: Math.round(r.v * 10) / 10, nome: `${r.nome} (${f(r.v)} m)` }))
      .sort((a, b) => a.v - b.v);
  return { x: pulisci(x), y: pulisci(y) };
}

// Aggancio: il riferimento più vicino entro la tolleranza
export function piuVicino(v: number, rif: Riferimento[], tolleranza: number): Riferimento | null {
  let meglio: Riferimento | null = null;
  for (const r of rif) if (Math.abs(r.v - v) <= tolleranza && (!meglio || Math.abs(r.v - v) < Math.abs(meglio.v - v))) meglio = r;
  return meglio;
}

// Spostando una parte si agganciano i suoi bordi o il suo centro
export function agganciaSpostamento(a: Rettangolo, rif: Riferimenti, tolleranza: number) {
  const guide: { x: number[]; y: number[] } = { x: [], y: [] };
  const r = { ...a };
  for (const asse of ["x", "y"] as const) {
    const pos = asse === "x" ? a.x : a.y;
    const dim = asse === "x" ? a.w : a.h;
    let migliore: { d: number; v: number } | null = null;
    for (const [offset] of [[0], [dim / 2], [dim]]) {
      const t = piuVicino(pos + offset, rif[asse], tolleranza);
      if (t && (!migliore || Math.abs(t.v - pos - offset) < Math.abs(migliore.d))) migliore = { d: t.v - pos - offset, v: t.v };
    }
    if (migliore) {
      if (asse === "x") r.x += migliore.d;
      else r.y += migliore.d;
      guide[asse].push(migliore.v);
    }
  }
  return { area: r, guide };
}

// Riferimento successivo in una direzione (per "appoggia a...")
export function prossimo(v: number, rif: Riferimento[], verso: -1 | 1): Riferimento | null {
  const l = rif.filter((r) => (verso < 0 ? r.v < v - 0.05 : r.v > v + 0.05));
  if (!l.length) return null;
  return verso < 0 ? l[l.length - 1] : l[0];
}
