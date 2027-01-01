import { areaEsercizio, leggiEsercizio, misureDefault, type Elemento, type Esercizio, type Misure, type Rettangolo, type Stazione } from "@/lib/seduta";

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
  stazioni: unknown;
  aspetti: unknown;
  rotazione: number | null;
  link: unknown;
  immagini: unknown;
};

export const COLONNE_ESERCIZIO = "id, titolo, descrizione, categoria_id, campo, area, elementi, stazioni, aspetti, rotazione, link, immagini";

export function leggiVoce(r: RigaEsercizio, categorie: { id: string; nome: string }[] = []): VoceLibreria {
  const e = leggiEsercizio(
    {
      titolo: r.titolo,
      descrizione: r.descrizione ?? "",
      campo: r.campo,
      // esercizi salvati prima: un solo disegno
      ...(Array.isArray(r.stazioni) && r.stazioni.length ? { stazioni: r.stazioni } : { area: r.area, elementi: r.elementi }),
      rotazione: r.rotazione,
      tipologia: r.categoria_id,
      aspetti: r.aspetti,
      link: r.link,
      immagini: r.immagini,
    },
    misureDefault(11),
  );
  return { ...e, id: r.id, categoriaId: r.categoria_id, categoria: categorie.find((c) => c.id === r.categoria_id)?.nome ?? null };
}

// Cosa si salva nella libreria: niente persone, gruppi o squadre fatte
export function perLibreria(e: Esercizio) {
  const campo = { lunghezza: e.campo.lunghezza, larghezza: e.campo.larghezza };
  return {
    titolo: e.titolo.trim(),
    descrizione: e.descrizione.trim() || null,
    campo,
    area: areaEsercizio(e),
    elementi: [],
    stazioni: e.stazioni.map((s) => ({ titolo: s.titolo, campo, area: s.area, elementi: s.elementi, tipo: s.tipo, perGruppo: s.perGruppo, squadre: s.squadre, jolly: s.jolly })),
    rotazione: e.rotazione,
    categoria_id: e.tipologia ?? null,
    aspetti: e.aspetti,
    link: e.link ?? [],
    immagini: e.immagini ?? [],
  };
}

const limita = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const tondo = (v: number) => Math.round(v * 10) / 10;

function spostaElemento(e: Elemento, dx: number, dy: number, m: Misure): Elemento {
  const x = (v: number) => limita(tondo(v + dx), 0, m.larghezza);
  const y = (v: number) => limita(tondo(v + dy), 0, m.lunghezza);
  if (e.t === "freccia") return { ...e, x1: x(e.x1), y1: y(e.y1), x2: x(e.x2), y2: y(e.y2) };
  return { ...e, x: x(e.x), y: y(e.y) } as Elemento;
}

// Porta un esercizio della libreria sul campo dell'allenamento: lo spazio
// delle sue stazioni va centrato nello spazio di destinazione (o sul campo)
// e i disegni lo seguono. Restano le persone dell'esercizio che sostituisce.
export function adattaDaLibreria(v: VoceLibreria, m: Misure, destinazione: Rettangolo | null, prima?: Esercizio): Esercizio {
  const sorgente = areaEsercizio(v) ?? { x: 0, y: 0, w: v.campo.larghezza, h: v.campo.lunghezza };
  const dest = destinazione ?? { x: 0, y: 0, w: m.larghezza, h: m.lunghezza };
  const w = Math.min(sorgente.w, m.larghezza);
  const h = Math.min(sorgente.h, m.lunghezza);
  const dx = tondo(limita(dest.x + (dest.w - w) / 2, 0, m.larghezza - w)) - sorgente.x;
  const dy = tondo(limita(dest.y + (dest.h - h) / 2, 0, m.lunghezza - h)) - sorgente.y;
  const stazioni: Stazione[] = v.stazioni.map((s) => ({
    ...s,
    campo: m,
    area: s.area
      ? {
          x: tondo(limita(s.area.x + dx, 0, m.larghezza - Math.min(s.area.w, m.larghezza))),
          y: tondo(limita(s.area.y + dy, 0, m.lunghezza - Math.min(s.area.h, m.lunghezza))),
          w: Math.min(s.area.w, m.larghezza),
          h: Math.min(s.area.h, m.lunghezza),
        }
      : null,
    elementi: s.elementi.map((e) => spostaElemento(e, dx, dy, m)),
    composizione: [],
    jollyPersone: [],
  }));
  return {
    titolo: v.titolo,
    descrizione: v.descrizione,
    campo: m,
    ...(v.tipologia ? { tipologia: v.tipologia } : {}),
    aspetti: v.aspetti,
    link: v.link ?? [],
    immagini: v.immagini ?? [],
    libreria: v.id,
    rotazione: v.rotazione,
    persone: prima?.persone ?? [],
    gruppi: [],
    stazioni,
    mister: prima?.mister ?? [],
  };
}
