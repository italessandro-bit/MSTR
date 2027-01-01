import {
  leggiEsercizio,
  misureDefault,
  type Elemento,
  type Esercizio,
  type Misure,
  type Rettangolo,
} from "@/lib/seduta";

// Esercizio della libreria della società (tabella "esercizio")
export type VoceLibreria = Esercizio & { id: string; categoria: string | null; categoriaId: string | null };

export type RigaEsercizio = {
  id: string;
  titolo: string;
  descrizione: string | null;
  categoria_id: string | null;
  campo: unknown;
  area: unknown;
  elementi: unknown;
  link: unknown;
  immagini: unknown;
};

export const COLONNE_ESERCIZIO = "id, titolo, descrizione, categoria_id, campo, area, elementi, link, immagini";

export function leggiVoce(r: RigaEsercizio, categorie: { id: string; nome: string }[] = []): VoceLibreria {
  const def = misureDefault(11);
  const e = leggiEsercizio(
    { titolo: r.titolo, descrizione: r.descrizione ?? "", campo: r.campo, area: r.area, elementi: r.elementi, link: r.link, immagini: r.immagini },
    def,
  );
  return {
    ...e,
    campo: { lunghezza: e.campo.lunghezza, larghezza: e.campo.larghezza },
    id: r.id,
    categoriaId: r.categoria_id,
    categoria: categorie.find((c) => c.id === r.categoria_id)?.nome ?? null,
  };
}

const limita = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function sposta(e: Elemento, dx: number, dy: number, m: Misure): Elemento {
  const x = (v: number) => limita(Math.round((v + dx) * 10) / 10, 0, m.larghezza);
  const y = (v: number) => limita(Math.round((v + dy) * 10) / 10, 0, m.lunghezza);
  if (e.t === "freccia") return { ...e, x1: x(e.x1), y1: y(e.y1), x2: x(e.x2), y2: y(e.y2) };
  return { ...e, x: x(e.x), y: y(e.y) } as Elemento;
}

// Porta un esercizio della libreria sul campo dell'allenamento: lo spazio
// dell'esercizio (con le sue misure) va dentro lo spazio di destinazione,
// centrato, e il disegno lo segue
export function adattaDaLibreria(v: VoceLibreria, m: Misure, destinazione: Rettangolo | null, mister?: string): Esercizio {
  const sorgente = v.area ?? { x: 0, y: 0, w: v.campo.larghezza, h: v.campo.lunghezza };
  const dest = destinazione ?? { x: 0, y: 0, w: m.larghezza, h: m.lunghezza };
  const w = Math.min(sorgente.w, m.larghezza);
  const h = Math.min(sorgente.h, m.lunghezza);
  const area: Rettangolo = {
    x: Math.round(limita(dest.x + (dest.w - w) / 2, 0, m.larghezza - w) * 10) / 10,
    y: Math.round(limita(dest.y + (dest.h - h) / 2, 0, m.lunghezza - h) * 10) / 10,
    w,
    h,
  };
  const dx = area.x - sorgente.x;
  const dy = area.y - sorgente.y;
  return {
    titolo: v.titolo,
    descrizione: v.descrizione,
    campo: m,
    area,
    elementi: v.elementi.map((e) => sposta(e, dx, dy, m)),
    link: v.link ?? [],
    immagini: v.immagini ?? [],
    libreria: v.id,
    ...(mister ? { mister } : {}),
  };
}
